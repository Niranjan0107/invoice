import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { paymentSchema } from "@/lib/validation";
import { round2 } from "@/lib/utils";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment data" },
      { status: 400 }
    );
  }

  const { data: invoice } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const { error: payError } = await supabase.from("invoice_payments").insert({
    invoice_id: id,
    user_id: user.id,
    amount: parsed.data.amount,
    payment_date: parsed.data.payment_date,
    payment_method: parsed.data.payment_method,
    reference_number: parsed.data.reference_number || null,
    notes: parsed.data.notes || null,
  });

  if (payError) {
    return NextResponse.json({ error: payError.message }, { status: 500 });
  }

  const newPaid = Math.min(
    Number(invoice.grand_total),
    round2(Number(invoice.amount_paid) + parsed.data.amount)
  );
  const paymentStatus =
    newPaid >= Number(invoice.grand_total)
      ? "paid"
      : newPaid > 0
      ? "partial"
      : "unpaid";
  const status =
    paymentStatus === "paid"
      ? "paid"
      : paymentStatus === "partial"
      ? "partially_paid"
      : invoice.status;

  const { data: updated, error: updError } = await supabase
    .from("invoices")
    .update({
      amount_paid: newPaid,
      payment_status: paymentStatus,
      status,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, items:invoice_items(*), payments:invoice_payments(*)")
    .single();

  if (updError) {
    return NextResponse.json({ error: updError.message }, { status: 500 });
  }

  return NextResponse.json({ invoice: updated }, { status: 201 });
}
