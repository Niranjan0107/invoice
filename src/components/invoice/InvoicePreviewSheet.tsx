"use client";

import React from "react";
import type { Invoice, TemplateSlug } from "@/types/database";
import { cn, formatCurrency, formatDate } from "@/lib/utils";

interface InvoicePreviewSheetProps {
  invoice: Invoice;
  templateOverride?: TemplateSlug;
}

export function InvoicePreviewSheet({
  invoice,
  templateOverride,
}: InvoicePreviewSheetProps) {
  const template = templateOverride || invoice.template_slug || "classic-blue";
  const biz = invoice.business_snapshot;
  const cust = invoice.customer_snapshot;
  const items = invoice.items || [];

  const isExecutive = template === "executive-navy";
  const isMinimal = template === "modern-minimal";

  return (
    <div
      className={cn(
        "print-sheet bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm overflow-hidden max-w-[820px] mx-auto",
        isMinimal && "border-slate-300"
      )}
    >
      {/* Header */}
      <div
        className={cn(
          "p-6 sm:p-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6",
          isExecutive
            ? "bg-[#0F172A] text-white"
            : isMinimal
            ? "border-b border-slate-200"
            : "border-b-4 border-[#2563EB] bg-slate-50/60"
        )}
      >
        <div className="flex items-start gap-4">
          {biz.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={biz.logo_url}
              alt={biz.business_name}
              className="h-14 w-14 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0"
            />
          )}
          <div className="space-y-1">
            <h2
              className={cn(
                "text-xl font-bold tracking-tight",
                isExecutive ? "text-white" : "text-[#0F172A]"
              )}
            >
              {biz.business_name}
            </h2>
            <p
              className={cn(
                "text-xs leading-relaxed max-w-xs",
                isExecutive ? "text-slate-300" : "text-slate-600"
              )}
            >
              {[biz.address, biz.city, biz.state, biz.pincode]
                .filter(Boolean)
                .join(", ")}
            </p>
            {biz.gstin && (
              <p
                className={cn(
                  "text-xs font-mono",
                  isExecutive ? "text-blue-300" : "text-slate-700"
                )}
              >
                GSTIN: {biz.gstin}
              </p>
            )}
            <p
              className={cn(
                "text-xs",
                isExecutive ? "text-slate-300" : "text-slate-500"
              )}
            >
              {[biz.phone, biz.email].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        <div className="sm:text-right space-y-1.5">
          <div
            className={cn(
              "text-xs font-bold uppercase tracking-widest",
              isExecutive
                ? "text-blue-300"
                : isMinimal
                ? "text-slate-500"
                : "text-[#2563EB]"
            )}
          >
            Tax Invoice
          </div>
          <div
            className={cn(
              "text-2xl font-bold tracking-tight",
              isExecutive ? "text-white" : "text-[#0F172A]"
            )}
          >
            {invoice.invoice_number}
          </div>
          <div
            className={cn(
              "text-xs space-y-0.5",
              isExecutive ? "text-slate-300" : "text-slate-600"
            )}
          >
            <div>Invoice Date: {formatDate(invoice.invoice_date)}</div>
            <div>Due Date: {formatDate(invoice.due_date)}</div>
            {invoice.place_of_supply && (
              <div>Place of Supply: {invoice.place_of_supply}</div>
            )}
          </div>
        </div>
      </div>

      {/* Bill To & Summary */}
      <div className="p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Bill To
            </div>
            <div className="font-semibold text-base text-[#0F172A]">
              {cust.name}
            </div>
            {(cust.billing_address || cust.city || cust.state) && (
              <p className="text-xs text-slate-600 leading-relaxed">
                {[cust.billing_address, cust.city, cust.state, cust.pincode]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
            {cust.gstin && (
              <p className="text-xs font-mono text-slate-700">
                GSTIN: {cust.gstin}
              </p>
            )}
            {(cust.phone || cust.email) && (
              <p className="text-xs text-slate-500">
                {[cust.phone, cust.email].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          <div className="sm:text-right flex flex-col sm:items-end justify-center">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 inline-block text-left sm:text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Amount Due
              </div>
              <div className="text-xl font-bold text-[#2563EB]">
                {formatCurrency(
                  Math.max(0, invoice.grand_total - (invoice.amount_paid || 0))
                )}
              </div>
              <div className="text-[11px] text-slate-500">
                Total: {formatCurrency(invoice.grand_total)}
              </div>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr
                className={cn(
                  "border-y text-[11px] uppercase tracking-wider",
                  isExecutive
                    ? "bg-slate-100 border-slate-200 text-slate-700"
                    : isMinimal
                    ? "border-slate-300 text-slate-500"
                    : "bg-blue-50/70 border-blue-100 text-[#0F172A]"
                )}
              >
                <th className="py-2.5 px-2 font-semibold">#</th>
                <th className="py-2.5 px-2 font-semibold">Item & Description</th>
                <th className="py-2.5 px-2 font-semibold text-right">Qty</th>
                <th className="py-2.5 px-2 font-semibold text-right">Rate</th>
                <th className="py-2.5 px-2 font-semibold text-right">GST</th>
                <th className="py-2.5 px-2 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-3 px-2 text-slate-400 align-top">
                    {idx + 1}
                  </td>
                  <td className="py-3 px-2 align-top">
                    <div className="font-medium text-[#0F172A] whitespace-pre-line">
                      {item.description}
                    </div>
                    {item.hsn_sac_code && (
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        HSN/SAC: {item.hsn_sac_code}
                      </div>
                    )}
                    {item.discount_percent > 0 && (
                      <div className="text-[11px] text-emerald-600">
                        Discount: {item.discount_percent}%
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-2 text-right align-top">
                    {item.quantity}
                  </td>
                  <td className="py-3 px-2 text-right align-top">
                    {formatCurrency(item.unit_price)}
                  </td>
                  <td className="py-3 px-2 text-right align-top">
                    {invoice.tax_type === "none" ? "0%" : `${item.gst_rate}%`}
                  </td>
                  <td className="py-3 px-2 text-right font-semibold text-[#0F172A] align-top">
                    {formatCurrency(item.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals & Amount in Words */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-200">
          <div className="space-y-3 text-xs">
            <div>
              <div className="font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
                Amount in Words
              </div>
              <p className="font-medium text-[#0F172A] mt-0.5">
                {invoice.amount_in_words}
              </p>
            </div>

            {(biz.bank_name || biz.account_number || biz.upi_id) && (
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1">
                <div className="font-semibold text-[#0F172A] text-xs mb-1">
                  Payment Details
                </div>
                {biz.bank_name && (
                  <p className="text-slate-600">Bank: {biz.bank_name}</p>
                )}
                {biz.account_holder_name && (
                  <p className="text-slate-600">
                    A/C Name: {biz.account_holder_name}
                  </p>
                )}
                {biz.account_number && (
                  <p className="text-slate-600 font-mono">
                    A/C No: {biz.account_number}
                  </p>
                )}
                {biz.ifsc_code && (
                  <p className="text-slate-600 font-mono">
                    IFSC: {biz.ifsc_code}
                  </p>
                )}
                {biz.upi_id && (
                  <p className="text-[#2563EB] font-semibold">
                    UPI ID: {biz.upi_id}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(invoice.subtotal)}</span>
            </div>
            {invoice.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span>-{formatCurrency(invoice.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Taxable Amount</span>
              <span>{formatCurrency(invoice.taxable_amount)}</span>
            </div>
            {invoice.tax_type === "cgst_sgst" && (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>CGST</span>
                  <span>{formatCurrency(invoice.cgst_amount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>SGST</span>
                  <span>{formatCurrency(invoice.sgst_amount)}</span>
                </div>
              </>
            )}
            {invoice.tax_type === "igst" && (
              <div className="flex justify-between text-slate-600">
                <span>IGST</span>
                <span>{formatCurrency(invoice.igst_amount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base text-[#0F172A] pt-2 border-t border-slate-200">
              <span>Grand Total</span>
              <span className="text-[#2563EB]">
                {formatCurrency(invoice.grand_total)}
              </span>
            </div>
            {invoice.amount_paid > 0 && (
              <div className="flex justify-between text-xs text-emerald-700 font-medium">
                <span>Amount Paid</span>
                <span>{formatCurrency(invoice.amount_paid)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer: Notes, Terms & Signature */}
        <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-600">
          <div className="sm:col-span-2 space-y-2">
            {invoice.payment_instructions && (
              <div>
                <span className="font-semibold text-slate-700">
                  Payment Instructions:{" "}
                </span>
                {invoice.payment_instructions}
              </div>
            )}
            {invoice.notes && (
              <div>
                <span className="font-semibold text-slate-700">Notes: </span>
                {invoice.notes}
              </div>
            )}
            {invoice.terms_and_conditions && (
              <div>
                <span className="font-semibold text-slate-700">
                  Terms & Conditions:{" "}
                </span>
                {invoice.terms_and_conditions}
              </div>
            )}
          </div>

          <div className="sm:text-right flex flex-col justify-end pt-4 sm:pt-0">
            <div className="border-t border-slate-300 pt-2 inline-block sm:ml-auto w-44 text-center">
              <div className="font-semibold text-[#0F172A]">
                {biz.business_name}
              </div>
              <div className="text-[11px] text-slate-400">
                Authorized Signatory
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
