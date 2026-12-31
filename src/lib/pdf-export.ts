"use client";

import React from "react";
import { pdf } from "@react-pdf/renderer";
import type { Invoice } from "@/types/database";
import { InvoicePdfDocument } from "@/components/invoice/InvoicePdfDocument";

export async function generateInvoicePdfBlob(invoice: Invoice): Promise<Blob> {
  const doc = React.createElement(InvoicePdfDocument, { invoice });
  // @ts-expect-error @react-pdf/renderer typing expects DocumentProps root
  const blob = await pdf(doc).toBlob();
  return blob;
}

export async function downloadInvoicePdf(invoice: Invoice): Promise<void> {
  const blob = await generateInvoicePdfBlob(invoice);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${invoice.invoice_number}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
