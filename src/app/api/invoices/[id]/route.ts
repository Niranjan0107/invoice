import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { calculateInvoiceTotals } from "@/lib/invoice-math";
import { buildInvoiceEditSummary } from "@/lib/invoice-history";

export async function GET(
  _request: Request,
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

  const { data: invoice, error } = await supabase
    .from("invoices")
    .select("*, items:invoice_items(*), payments:invoice_payments(*)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  return NextResponse.json({ invoice });
}

export async function PUT(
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
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from("invoices")
    .select("*, items:invoice_items(id)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const updateFields: Record<string, unknown> = {};
  if (body.status) updateFields.status = body.status;
  if (body.payment_status) updateFields.payment_status = body.payment_status;
  if (body.invoice_date) updateFields.invoice_date = body.invoice_date;
  if (body.due_date) updateFields.due_date = body.due_date;
  if (body.place_of_supply !== undefined) updateFields.place_of_supply = body.place_of_supply;
  if (body.tax_type) updateFields.tax_type = body.tax_type;
  if (body.template_slug) updateFields.template_slug = body.template_slug;
  if (body.notes !== undefined) updateFields.notes = body.notes;
  if (body.terms_and_conditions !== undefined) {
    updateFields.terms_and_conditions = body.terms_and_conditions;
  }
  if (body.customer_snapshot) updateFields.customer_snapshot = body.customer_snapshot;
  if (body.business_snapshot) updateFields.business_snapshot = body.business_snapshot;
  if (body.deleted_at !== undefined) updateFields.deleted_at = body.deleted_at;

  const existingHistory = Array.isArray(existing.activity_history)
    ? existing.activity_history
    : [];
  const actionLabel =
    body.deleted_at === null
      ? "restored"
      : body.template_slug && !body.items
      ? "layout_updated"
      : "edited";
  const editDetails =
    actionLabel === "restored"
      ? "Restored from Deleted"
      : buildInvoiceEditSummary(existing, {
          status: body.status,
          invoice_date: body.invoice_date,
          due_date: body.due_date,
          tax_type: body.tax_type,
          template_slug: body.template_slug,
          grand_total:
            typeof updateFields.grand_total === "number"
              ? updateFields.grand_total
              : undefined,
          customer_name: body.customer_snapshot?.name,
          items_count: Array.isArray(body.items) ? body.items.length : undefined,
          existing_items_count: Array.isArray(existing.items)
            ? existing.items.length
            : undefined,
          notes: body.notes,
        });
  updateFields.activity_history = [
    ...existingHistory,
    {
      action: actionLabel,
      timestamp: new Date().toISOString(),
      details: editDetails,
    },
  ];

  if (Array.isArray(body.items) && body.items.length > 0) {
    const totals = calculateInvoiceTotals(
      body.items,
      body.tax_type || existing.tax_type,
      Number(body.extra_discount) || 0
    );
    updateFields.subtotal = totals.subtotal;
    updateFields.discount_amount = totals.discount_amount;
    updateFields.taxable_amount = totals.taxable_amount;
    updateFields.cgst_amount = totals.cgst_amount;
    updateFields.sgst_amount = totals.sgst_amount;
    updateFields.igst_amount = totals.igst_amount;
    updateFields.total_tax = totals.total_tax;
    updateFields.grand_total = totals.grand_total;
    updateFields.amount_in_words = totals.amount_in_words;

    await supabase
      .from("invoice_items")
      .delete()
      .eq("invoice_id", id)
      .eq("user_id", user.id);

    await supabase.from("invoice_items").insert(
      totals.items.map((item) => ({
        invoice_id: id,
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
      }))
    );
  }

  let { data: updated, error } = await supabase
    .from("invoices")
    .update(updateFields)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, items:invoice_items(*), payments:invoice_payments(*)")
    .single();

  if (
    error &&
    (error.message.includes("activity_history") ||
      error.message.includes("deleted_at"))
  ) {
    const { activity_history: _a, deleted_at: _d, ...fallbackFields } = updateFields;
    void _a;
    void _d;
    const retry = await supabase
      .from("invoices")
      .update(fallbackFields)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*, items:invoice_items(*), payments:invoice_payments(*)")
      .single();
    updated = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ invoice: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const permanent = url.searchParams.get("permanent") === "true";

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

  if (permanent) {
    const { error } = await supabase
      .from("invoices")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ deleted: true, permanent: true });
  }

  const { data: existing } = await supabase
    .from("invoices")
    .select("activity_history")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  const existingHistory = Array.isArray(existing?.activity_history)
    ? existing.activity_history
    : [];
  const now = new Date().toISOString();

  const { data: softDeleted, error } = await supabase
    .from("invoices")
    .update({
      deleted_at: now,
      activity_history: [
        ...existingHistory,
        {
          action: "deleted",
          timestamp: now,
          details: "Moved to Deleted (auto-removes after 30 days)",
        },
      ],
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*, items:invoice_items(*), payments:invoice_payments(*)")
    .single();

  if (error) {
    // Fallback to hard delete if deleted_at column doesn't exist yet
    if (error.message.includes("deleted_at")) {
      const { error: hardErr } = await supabase
        .from("invoices")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (hardErr) {
        return NextResponse.json({ error: hardErr.message }, { status: 500 });
      }
      return NextResponse.json({ deleted: true, permanent: true });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true, invoice: softDeleted });
}
