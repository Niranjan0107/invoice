import { NextResponse } from "next/server";
import { getOpenAIClient, getOpenAIModel } from "@/lib/openai";
import { checkRateLimit } from "@/lib/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";

const FALLBACK_TEMPLATES: Record<string, (p: Record<string, string>) => string> = {
  upcoming: (p) =>
    `Hi ${p.customerName}, this is a friendly reminder from ${p.businessName} that invoice ${p.invoiceNumber} for ${p.amount} is due on ${p.dueDate}.${p.upi} Thank you!`,
  due_today: (p) =>
    `Hi ${p.customerName}, invoice ${p.invoiceNumber} for ${p.amount} from ${p.businessName} is due today (${p.dueDate}).${p.upi} Please share the payment confirmation once completed.`,
  overdue: (p) =>
    `Hi ${p.customerName}, invoice ${p.invoiceNumber} for ${p.amount} (due ${p.dueDate}) is currently overdue. Kindly process the payment at your earliest convenience.${p.upi} — ${p.businessName}`,
  final: (p) =>
    `Dear ${p.customerName}, this is a final reminder regarding overdue invoice ${p.invoiceNumber} for ${p.amount} (due ${p.dueDate}) from ${p.businessName}. Please settle this balance immediately or contact us if there is any issue.${p.upi}`,
  thank_you: (p) =>
    `Hi ${p.customerName}, thank you for your payment for invoice ${p.invoiceNumber} (${p.amount})! We appreciate your promptness and look forward to working with you again. — ${p.businessName}`,
};

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const supabase = await createServerSupabaseClient();
  let userId: string | null = null;

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id || null;
  }

  const rl = checkRateLimit(`reminder:${userId || ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const reminderType = String(body?.reminderType || "upcoming");
  const invoiceNumber = String(body?.invoiceNumber || "INV-001");
  const customerName = String(body?.customerName || "Customer");
  const businessName = String(body?.businessName || "Our Business");
  const amount = formatCurrency(Number(body?.amount) || 0);
  const dueDate = String(body?.dueDate || "");
  const upiId = body?.upiId ? ` You can pay via UPI: ${body.upiId}.` : "";

  const openai = getOpenAIClient();
  if (!openai) {
    const fn = FALLBACK_TEMPLATES[reminderType] || FALLBACK_TEMPLATES.upcoming;
    return NextResponse.json({
      message: fn({
        customerName,
        businessName,
        invoiceNumber,
        amount,
        dueDate,
        upi: upiId,
      }),
      provider: "fallback",
    });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: getOpenAIModel(),
      temperature: 0.4,
      max_tokens: 180,
      messages: [
        {
          role: "system",
          content:
            "Write a short, polite, WhatsApp-ready payment reminder message. Include only the provided facts (customer name, business name, invoice number, amount, due date, UPI if given). Do not invent anything.",
        },
        {
          role: "user",
          content: `Reminder type: ${reminderType}\nCustomer: ${customerName}\nBusiness: ${businessName}\nInvoice: ${invoiceNumber}\nAmount: ${amount}\nDue Date: ${dueDate}${upiId}`,
        },
      ],
    });

    const message =
      completion.choices[0]?.message?.content?.trim() ||
      FALLBACK_TEMPLATES.upcoming({
        customerName,
        businessName,
        invoiceNumber,
        amount,
        dueDate,
        upi: upiId,
      });

    if (supabase && userId) {
      await supabase.from("ai_usage_logs").insert({
        user_id: userId,
        feature: "payment_reminder",
        prompt_tokens: completion.usage?.prompt_tokens || 0,
        completion_tokens: completion.usage?.completion_tokens || 0,
        status: "success",
      });
    }

    return NextResponse.json({ message, provider: "openai" });
  } catch (err) {
    console.error("OpenAI reminder error:", err);
    const fn = FALLBACK_TEMPLATES[reminderType] || FALLBACK_TEMPLATES.upcoming;
    return NextResponse.json({
      message: fn({
        customerName,
        businessName,
        invoiceNumber,
        amount,
        dueDate,
        upi: upiId,
      }),
      provider: "fallback",
    });
  }
}
