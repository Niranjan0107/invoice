import { NextResponse } from "next/server";
import { getOpenAIClient, getOpenAIModel } from "@/lib/openai";
import { checkRateLimit } from "@/lib/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";
import type { Invoice } from "@/types/database";

function buildDeterministicAnswer(question: string, invoices: Invoice[]): string {
  const q = question.toLowerCase();
  const today = new Date().toISOString().split("T")[0];
  const thisMonth = today.slice(0, 7);

  const nonDraft = invoices.filter((i) => i.status !== "draft");
  const totalInvoiced = nonDraft.reduce((s, i) => s + Number(i.grand_total), 0);
  const totalPaid = nonDraft.reduce((s, i) => s + Number(i.amount_paid || 0), 0);
  const pendingTotal = nonDraft.reduce(
    (s, i) => s + Math.max(0, Number(i.grand_total) - Number(i.amount_paid || 0)),
    0
  );

  const overdue = nonDraft.filter(
    (i) =>
      i.status === "overdue" ||
      (i.status !== "paid" &&
        i.due_date < today &&
        Number(i.grand_total) - Number(i.amount_paid || 0) > 0)
  );

  const unpaid = nonDraft.filter(
    (i) => Number(i.grand_total) - Number(i.amount_paid || 0) > 0
  );

  if (q.includes("this month")) {
    const monthInvs = nonDraft.filter((i) => i.invoice_date.startsWith(thisMonth));
    const monthTotal = monthInvs.reduce((s, i) => s + Number(i.grand_total), 0);
    return `This month (${thisMonth}), you have ${monthInvs.length} invoice(s) totaling ${formatCurrency(monthTotal)}.`;
  }

  if (q.includes("overdue")) {
    if (overdue.length === 0) return "Great news — you have no overdue invoices right now.";
    const lines = overdue.map(
      (i) =>
        `• ${i.invoice_number} (${i.customer_snapshot?.name || "Customer"}) — Balance: ${formatCurrency(
          Number(i.grand_total) - Number(i.amount_paid || 0)
        )} (Due ${i.due_date})`
    );
    return `You have ${overdue.length} overdue invoice(s):\n${lines.join("\n")}`;
  }

  if (q.includes("pending")) {
    return `Your total pending payment across ${unpaid.length} unpaid/partial invoice(s) is ${formatCurrency(pendingTotal)}.`;
  }

  if (q.includes("unpaid")) {
    if (unpaid.length === 0) return "All your finalized invoices are paid!";
    const lines = unpaid.map(
      (i) =>
        `• ${i.invoice_number} (${i.customer_snapshot?.name || "Customer"}) — Due: ${formatCurrency(
          Number(i.grand_total) - Number(i.amount_paid || 0)
        )}`
    );
    return `Here are your unpaid invoices:\n${lines.join("\n")}`;
  }

  if (q.includes("top customer")) {
    const byCustomer = new Map<string, number>();
    for (const inv of nonDraft) {
      const name = inv.customer_snapshot?.name || "Unknown";
      byCustomer.set(name, (byCustomer.get(name) || 0) + Number(inv.grand_total));
    }
    const sorted = [...byCustomer.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (sorted.length === 0) return "No customer invoice data available yet.";
    return `Your top customers by invoiced amount:\n${sorted
      .map(([name, amt], idx) => `${idx + 1}. ${name} — ${formatCurrency(amt)}`)
      .join("\n")}`;
  }

  return `Summary of your account: ${nonDraft.length} finalized invoice(s) totaling ${formatCurrency(totalInvoiced)}, ${formatCurrency(totalPaid)} paid, and ${formatCurrency(pendingTotal)} pending across ${unpaid.length} invoice(s).`;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const supabase = await createServerSupabaseClient();
  let userId: string | null = null;
  let invoices: Invoice[] = [];

  const body = await request.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim() : "";

  if (!question) {
    return NextResponse.json({ error: "Please enter a question." }, { status: 400 });
  }

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      userId = user.id;
      const { data } = await supabase
        .from("invoices")
        .select("*")
        .eq("user_id", user.id)
        .order("invoice_date", { ascending: false })
        .limit(200);
      invoices = (data as Invoice[]) || [];
    } else if (Array.isArray(body?.demoInvoices)) {
      invoices = body.demoInvoices as Invoice[];
    }
  } else if (Array.isArray(body?.demoInvoices)) {
    invoices = body.demoInvoices as Invoice[];
  }

  const rl = checkRateLimit(`assistant:${userId || ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }

  const openai = getOpenAIClient();
  if (!openai) {
    return NextResponse.json({
      answer: buildDeterministicAnswer(question, invoices),
      provider: "fallback",
    });
  }

  const compactInvoices = invoices.map((i) => ({
    invoice_number: i.invoice_number,
    customer: i.customer_snapshot?.name,
    status: i.status,
    payment_status: i.payment_status,
    invoice_date: i.invoice_date,
    due_date: i.due_date,
    grand_total: i.grand_total,
    amount_paid: i.amount_paid,
    balance_due: Math.max(0, Number(i.grand_total) - Number(i.amount_paid || 0)),
  }));

  try {
    const completion = await openai.chat.completions.create({
      model: getOpenAIModel(),
      temperature: 0.2,
      max_tokens: 350,
      messages: [
        {
          role: "system",
          content: `You are Invoicely AI Business Assistant. Answer the user's question strictly using ONLY the provided JSON invoice records belonging to this user. Format currency in INR (₹). Today's date is ${new Date().toISOString().split("T")[0]}.`,
        },
        {
          role: "user",
          content: `User's invoices:\n${JSON.stringify(compactInvoices)}\n\nQuestion: ${question}`,
        },
      ],
    });

    const answer =
      completion.choices[0]?.message?.content?.trim() ||
      buildDeterministicAnswer(question, invoices);

    if (supabase && userId) {
      await supabase.from("ai_usage_logs").insert({
        user_id: userId,
        feature: "business_assistant",
        prompt_tokens: completion.usage?.prompt_tokens || 0,
        completion_tokens: completion.usage?.completion_tokens || 0,
        status: "success",
      });
    }

    return NextResponse.json({ answer, provider: "openai" });
  } catch (err) {
    console.error("OpenAI assistant error:", err);
    return NextResponse.json({
      answer: buildDeterministicAnswer(question, invoices),
      provider: "fallback",
    });
  }
}
