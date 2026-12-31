import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createInvoiceSchema } from "@/lib/validation";
import { calculateInvoiceTotals } from "@/lib/invoice-math";

export async function GET() {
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

  // Auto-purge invoices in Trash older than 30 days (best-effort)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  await supabase
    .from("invoices")
    .delete()
    .eq("user_id", user.id)
    .not("deleted_at", "is", null)
    .lt("deleted_at", thirtyDaysAgo);

  const { data: invoices, error } = await supabase
    .from("invoices")
    .select("*, items:invoice_items(*), payments:invoice_payments(*)")
    .eq("user_id", user.id)
    .order("invoice_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ invoices: invoices || [] });
}

export async function POST(request: Request) {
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
  const parsed = createInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid invoice payload" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Protect against duplicate invoice numbers per user
  const { data: existingInv } = await supabase
    .from("invoices")
    .select("id")
    .eq("user_id", user.id)
    .eq("invoice_number", data.invoice_number)
    .maybeSingle();

  if (existingInv) {
    return NextResponse.json(
      { error: `Invoice number ${data.invoice_number} already exists.` },
      { status: 409 }
    );
  }

  // Server-side authoritative financial calculation
  const totals = calculateInvoiceTotals(
    data.items,
    data.tax_type,
    data.extra_discount
  );

  const { data: biz } = await supabase
    .from("businesses")
    .select("id, next_invoice_number")
    .eq("user_id", user.id)
    .maybeSingle();

  const paymentStatus = data.status === "paid" ? "paid" : "unpaid";
  const amountPaid = data.status === "paid" ? totals.grand_total : 0;

  const { data: invoice, error: invError } = await supabase
    .from("invoices")
    .insert({
      user_id: user.id,
      business_id: biz?.id || null,
      customer_id: data.customer_id || null,
      invoice_number: data.invoice_number,
      status: data.status,
      payment_status: paymentStatus,
      invoice_date: data.invoice_date,
      due_date: data.due_date,
      place_of_supply: data.place_of_supply || null,
      tax_type: data.tax_type,
      template_slug: data.template_slug,
      subtotal: totals.subtotal,
      discount_amount: totals.discount_amount,
      taxable_amount: totals.taxable_amount,
      cgst_amount: totals.cgst_amount,
      sgst_amount: totals.sgst_amount,
      igst_amount: totals.igst_amount,
      total_tax: totals.total_tax,
      grand_total: totals.grand_total,
      amount_paid: amountPaid,
      amount_in_words: totals.amount_in_words,
      notes: data.notes || null,
      terms_and_conditions: data.terms_and_conditions || null,
      payment_instructions: data.payment_instructions || null,
      business_snapshot: data.business_snapshot,
      customer_snapshot: data.customer_snapshot,
      source: data.source,
    })
    .select()
    .single();

  if (invError || !invoice) {
    return NextResponse.json(
      { error: invError?.message || "Failed to create invoice" },
      { status: 500 }
    );
  }

  const itemRows = totals.items.map((item) => ({
    invoice_id: invoice.id,
    user_id: user.id,
    description: item.description,
    hsn_sac_code: item.hsn_sac_code || null,
    quantity: item.quantity,
    unit_price: item.unit_price,
    discount_percent: item.discount_percent,
    discount_amount: item.discount_amount,
    gst_rate: item.gst_rate,
    taxable_amount: item.taxable_amount,
    cgst_amount: item.cgst_amount,
    sgst_amount: item.sgst_amount,
    igst_amount: item.igst_amount,
    line_total: item.line_total,
    sort_order: item.sort_order,
  }));

  const { error: itemsError } = await supabase
    .from("invoice_items")
    .insert(itemRows);

  if (itemsError) {
    await supabase.from("invoices").delete().eq("id", invoice.id);
    return NextResponse.json({ error: itemsError.message }, { status: 500 });
  }

  if (biz) {
    await supabase
      .from("businesses")
      .update({ next_invoice_number: (biz.next_invoice_number || 1) + 1 })
      .eq("id", biz.id)
      .eq("user_id", user.id);
  }

  return NextResponse.json(
    { invoice: { ...invoice, items: itemRows, payments: [] } },
    { status: 201 }
  );
}
