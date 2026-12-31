import React, { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { DEMO_INVOICES } from "@/lib/demo-data";
import type { Invoice } from "@/types/database";
import { InvoicePreviewSheet } from "@/components/invoice/InvoicePreviewSheet";

async function SharedInvoiceContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  await connection();
  let invoice: Invoice | null = null;

  const admin = createAdminSupabaseClient();
  if (admin) {
    const { data } = await admin
      .from("invoices")
      .select("*, items:invoice_items(*)")
      .eq("share_token", token)
      .maybeSingle();
    if (data) invoice = data as Invoice;
  }

  if (!invoice) {
    invoice = DEMO_INVOICES.find((i) => i.share_token === token) || null;
  }

  if (!invoice) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center space-y-3 px-4">
        <h1 className="text-xl font-bold text-[#0F172A]">
          Invoice Link Unavailable
        </h1>
        <p className="text-sm text-slate-500">
          This invoice link may have expired or belongs to a local demo session.
        </p>
        <Link
          href="/"
          className="inline-block text-sm font-semibold text-[#2563EB] hover:underline"
        >
          Go to Invoicely AI
        </Link>
      </div>
    );
  }

  return (
    <div className="py-8 px-4 space-y-4">
      <div className="no-print max-w-[820px] mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-[#2563EB] text-white font-bold flex items-center justify-center text-sm">
            I
          </div>
          <span className="font-bold text-[#0F172A]">Invoicely AI</span>
        </div>
        <span className="text-xs text-slate-500">
          Shared Invoice · {invoice.invoice_number}
        </span>
      </div>
      <InvoicePreviewSheet invoice={invoice} />
    </div>
  );
}

export default function SharedInvoicePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="min-h-screen bg-slate-50">
      <Suspense
        fallback={
          <div className="py-20 text-center text-sm text-slate-500">
            Loading invoice...
          </div>
        }
      >
        <SharedInvoiceContent params={params} />
      </Suspense>
    </div>
  );
}
