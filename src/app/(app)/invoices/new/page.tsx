"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { InvoiceForm } from "@/components/invoice/InvoiceForm";

function NewInvoiceContent() {
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const initialMode =
    modeParam === "ai" || modeParam === "voice" ? modeParam : "manual";
  const initialPrompt = searchParams.get("prompt") || "";
  const initialCustomerId = searchParams.get("customerId") || "";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Create Invoice
        </h1>
        <p className="text-sm text-slate-500">
          Choose Manual, AI Text, or Voice input to draft and generate your invoice.
        </p>
      </div>

      <InvoiceForm
        initialMode={initialMode}
        initialPrompt={initialPrompt}
        initialCustomerId={initialCustomerId}
      />
    </div>
  );
}

export default function NewInvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      }
    >
      <NewInvoiceContent />
    </Suspense>
  );
}
