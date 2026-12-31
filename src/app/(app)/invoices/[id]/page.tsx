"use client";

import React, { Suspense, use, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit,
  Loader2,
  Mail,
  MessageCircle,
  Printer,
  Share2,
  Wallet,
} from "lucide-react";
import { useAppData } from "@/components/providers/AppDataProvider";
import { InvoicePreviewSheet } from "@/components/invoice/InvoicePreviewSheet";
import {
  downloadInvoicePdf,
  generateInvoicePdfBlob,
} from "@/lib/pdf-export";
import {
  formatCurrency,
  formatDate,
  getAppUrl,
  getStatusColor,
  getStatusLabel,
  toISODate,
} from "@/lib/utils";
import type { PaymentMethod, TemplateSlug } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

function InvoiceDetailContent({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const isJustCreated = searchParams.get("created") === "1";

  const { invoices, deletedInvoices, recordPayment, updateInvoice } = useAppData();
  const invoice =
    invoices.find((i) => i.id === id) ||
    deletedInvoices.find((i) => i.id === id);

  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Payment modal/panel
  const [showPayForm, setShowPayForm] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("upi");
  const [payRef, setPayRef] = useState("");
  const [payLoading, setPayLoading] = useState(false);

  // Reminder generator
  const [showReminder, setShowReminder] = useState(false);
  const [reminderType, setReminderType] = useState("upcoming");
  const [reminderText, setReminderText] = useState("");
  const [reminderLoading, setReminderLoading] = useState(false);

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

  const balanceDue = Math.max(
    0,
    invoice.grand_total - (invoice.amount_paid || 0)
  );
  const shareUrl = `${getAppUrl()}/share/${invoice.share_token}`;

  const handleNativeShare = async () => {
    setShareStatus(null);
    try {
      const blob = await generateInvoicePdfBlob(invoice);
      const file = new File([blob], `${invoice.invoice_number}.pdf`, {
        type: "application/pdf",
      });

      if (
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: `Invoice ${invoice.invoice_number}`,
          text: `Invoice ${invoice.invoice_number} from ${invoice.business_snapshot.business_name} for ${formatCurrency(invoice.grand_total)}`,
          files: [file],
        });
        setShareStatus("Share sheet opened.");
      } else if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `Invoice ${invoice.invoice_number}`,
          text: `Invoice ${invoice.invoice_number} for ${formatCurrency(invoice.grand_total)}`,
          url: shareUrl,
        });
        setShareStatus("Share link opened.");
      } else {
        await downloadInvoicePdf(invoice);
        setShareStatus(
          "Native file sharing is not supported on this browser—PDF downloaded instead."
        );
      }
    } catch {
      // User cancelled share
    }
  };

  const handleWhatsAppShare = async () => {
    setShareStatus(null);
    const msg = `Hello ${invoice.customer_snapshot.name},\n\nPlease find your invoice *${invoice.invoice_number}* from *${invoice.business_snapshot.business_name}*.\nAmount: *${formatCurrency(invoice.grand_total)}*\nDue Date: ${formatDate(invoice.due_date)}\n\nView Invoice: ${shareUrl}`;

    // Try Web Share API with PDF file first on mobile
    try {
      const blob = await generateInvoicePdfBlob(invoice);
      const file = new File([blob], `${invoice.invoice_number}.pdf`, {
        type: "application/pdf",
      });

      if (
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: `Invoice ${invoice.invoice_number}`,
          text: msg,
          files: [file],
        });
        return;
      }
    } catch {
      // Fallback to downloadable PDF + WhatsApp link
    }

    await downloadInvoicePdf(invoice);
    const phone = (invoice.customer_snapshot.phone || "").replace(/\D/g, "");
    const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setShareStatus(
      "PDF downloaded and WhatsApp opened with invoice summary. Attach the downloaded PDF in WhatsApp to send."
    );
  };

  const handleEmailShare = () => {
    const subject = `Invoice ${invoice.invoice_number} from ${invoice.business_snapshot.business_name}`;
    const body = `Hi ${invoice.customer_snapshot.name},\n\nPlease find your invoice ${invoice.invoice_number} for ${formatCurrency(invoice.grand_total)} (Due: ${formatDate(invoice.due_date)}).\n\nView online: ${shareUrl}\n\nThank you,\n${invoice.business_snapshot.business_name}`;
    const mailto = `mailto:${invoice.customer_snapshot.email || ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const link = document.createElement("a");
    link.href = mailto;
    link.click();
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    setPayLoading(true);
    try {
      await recordPayment(invoice.id, {
        amount: amt,
        payment_date: toISODate(),
        payment_method: payMethod,
        reference_number: payRef || undefined,
      });
      setShowPayForm(false);
      setPayAmount("");
      setPayRef("");
    } finally {
      setPayLoading(false);
    }
  };

  const handleGenerateReminder = async () => {
    setReminderLoading(true);
    try {
      const res = await fetch("/api/ai/payment-reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reminderType,
          invoiceNumber: invoice.invoice_number,
          customerName: invoice.customer_snapshot.name,
          businessName: invoice.business_snapshot.business_name,
          amount: balanceDue || invoice.grand_total,
          dueDate: formatDate(invoice.due_date),
          upiId: invoice.business_snapshot.upi_id,
        }),
      });
      const json = await res.json();
      if (res.ok) setReminderText(json.message);
    } finally {
      setReminderLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/invoices">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
                {invoice.invoice_number}
              </h1>
              <Badge className={getStatusColor(invoice.status)}>
                {getStatusLabel(invoice.status)}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {invoice.customer_snapshot.name} ·{" "}
              {formatCurrency(invoice.grand_total)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="color"
            title="Invoice Accent Color"
            value={invoice.business_snapshot.accent_color || "#2563EB"}
            onChange={(e) =>
              updateInvoice(invoice.id, {
                business_snapshot: {
                  ...invoice.business_snapshot,
                  accent_color: e.target.value,
                },
              })
            }
            className="h-9 w-9 rounded-xl border border-slate-200 bg-white p-1 cursor-pointer"
          />
          <Select
            value={invoice.template_slug}
            onChange={(e) =>
              updateInvoice(invoice.id, {
                template_slug: e.target.value as TemplateSlug,
              })
            }
            className="h-9 text-xs w-40"
          >
            <option value="classic-blue">Classic Split</option>
            <option value="modern-minimal">Modern Minimal</option>
            <option value="executive-navy">Executive Banner</option>
            <option value="compact-gst">Compact GST Pro</option>
            <option value="creative-sidebar">Creative Accent</option>
          </Select>
          <Link href={`/invoices/${invoice.id}/edit`}>
            <Button size="sm" variant="outline">
              <Edit className="h-3.5 w-3.5" />
              Edit
            </Button>
          </Link>
        </div>
      </div>

      {/* Success Banner */}
      {isJustCreated && (
        <div className="no-print rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <div className="text-sm">
            <span className="font-semibold">Invoice ready!</span> Download the
            PDF or share it instantly via WhatsApp, Email, or Native Share.
          </div>
        </div>
      )}

      {/* Share & Action Buttons */}
      <Card className="no-print">
        <CardContent className="p-4 flex flex-wrap gap-2">
          <Button onClick={() => downloadInvoicePdf(invoice)}>
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
          <Button
            variant="outline"
            onClick={handleWhatsAppShare}
            className="border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-100"
          >
            <MessageCircle className="h-4 w-4" />
            Share via WhatsApp
          </Button>
          <Button variant="outline" onClick={handleNativeShare}>
            <Share2 className="h-4 w-4" />
            Native Share
          </Button>
          <Button variant="outline" onClick={handleEmailShare}>
            <Mail className="h-4 w-4" />
            Email
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button variant="outline" onClick={handleCopyLink}>
            {copiedLink ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copiedLink ? "Copied!" : "Copy Link"}
          </Button>

          {balanceDue > 0 && (
            <Button
              variant="navy"
              onClick={() => {
                setPayAmount(String(balanceDue));
                setShowPayForm((v) => !v);
              }}
            >
              <Wallet className="h-4 w-4" />
              Record Payment
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => setShowReminder((v) => !v)}
          >
            <Bell className="h-4 w-4 text-[#2563EB]" />
            Payment Reminder
          </Button>
        </CardContent>
      </Card>

      {shareStatus && (
        <div className="no-print rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs text-blue-800">
          {shareStatus}
        </div>
      )}

      {/* Record Payment Form */}
      {showPayForm && (
        <Card className="no-print border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle>Record Payment</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleRecordPayment}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <Label>Amount (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  max={balanceDue}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label>Method</Label>
                <Select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer / NEFT</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="cheque">Cheque</option>
                  <option value="other">Other</option>
                </Select>
              </div>
              <div>
                <Label>Reference / UTR</Label>
                <Input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <Button type="submit" disabled={payLoading}>
                {payLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Payment
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* AI Payment Reminder Generator */}
      {showReminder && (
        <Card className="no-print border-blue-200 bg-blue-50/40">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#2563EB]" />
              AI Payment Reminder Generator
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2 items-center">
              <Select
                value={reminderType}
                onChange={(e) => setReminderType(e.target.value)}
                className="w-56 bg-white"
              >
                <option value="upcoming">Upcoming Payment</option>
                <option value="due_today">Payment Due Today</option>
                <option value="overdue">Overdue Payment</option>
                <option value="final">Final Payment Reminder</option>
                <option value="thank_you">Payment Received Thank-You</option>
              </Select>
              <Button
                type="button"
                onClick={handleGenerateReminder}
                disabled={reminderLoading}
              >
                {reminderLoading && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Generate Message
              </Button>
            </div>
            {reminderText && (
              <div className="space-y-2">
                <Textarea
                  value={reminderText}
                  onChange={(e) => setReminderText(e.target.value)}
                  rows={4}
                  className="bg-white"
                />
                <div className="flex gap-2 justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigator.clipboard.writeText(reminderText)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const phone = (
                        invoice.customer_snapshot.phone || ""
                      ).replace(/\D/g, "");
                      window.open(
                        `https://wa.me/${phone}?text=${encodeURIComponent(reminderText)}`,
                        "_blank",
                        "noopener,noreferrer"
                      );
                    }}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Share on WhatsApp
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* A4 Invoice Preview */}
      <InvoicePreviewSheet invoice={invoice} />

      {/* Activity & Edit History */}
      <Card className="no-print max-w-[820px] mx-auto">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Invoice Activity & Edit History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {invoice.activity_history && invoice.activity_history.length > 0 ? (
            [...invoice.activity_history].reverse().map((entry, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 py-1.5 border-b last:border-b-0 border-slate-100"
              >
                <div>
                  <span className="font-semibold capitalize text-[#0F172A]">
                    {entry.action.replace("_", " ")}
                  </span>
                  {entry.details && (
                    <span className="text-slate-500"> — {entry.details}</span>
                  )}
                </div>
                <span className="text-slate-400 shrink-0">
                  {new Date(entry.timestamp).toLocaleString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))
          ) : (
            <div className="flex items-center justify-between text-slate-500 py-1">
              <span>Created</span>
              <span>{formatDate(invoice.created_at)}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <div className="py-12 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      }
    >
      <InvoiceDetailContent id={id} />
    </Suspense>
  );
}
