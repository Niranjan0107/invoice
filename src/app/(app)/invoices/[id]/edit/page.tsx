"use client";

import React, { use } from "react";
import Link from "next/link";
import { useAppData } from "@/components/providers/AppDataProvider";
import { InvoiceForm } from "@/components/invoice/InvoiceForm";
import { Button } from "@/components/ui/button";

export default function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { invoices } = useAppData();
  const invoice = invoices.find((i) => i.id === id);

  if (!invoice) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-slate-500">Invoice not found.</p>
        <Link href="/invoices">
          <Button variant="outline">Back to Invoices</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Edit {invoice.invoice_number}
        </h1>
        <p className="text-sm text-slate-500">
          Update invoice line items, customer details, or tax settings.
        </p>
      </div>
      <InvoiceForm existingInvoice={invoice} />
    </div>
  );
}
