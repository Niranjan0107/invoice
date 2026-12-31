"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Download,
  Edit,
  Eye,
  FileText,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useAppData } from "@/components/providers/AppDataProvider";
import { downloadInvoicePdf } from "@/lib/pdf-export";
import {
  formatCurrency,
  formatDate,
  getStatusColor,
  getStatusLabel,
  toISODate,
} from "@/lib/utils";
import type { Invoice } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export default function InvoicesPage() {
  const router = useRouter();
  const {
    invoices,
    deletedInvoices,
    createInvoice,
    recordPayment,
    deleteInvoice,
    restoreInvoice,
    getNextInvoiceNumber,
  } = useAppData();

  const [activeTab, setActiveTab] = useState<"active" | "deleted">("active");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const sourceList = activeTab === "deleted" ? deletedInvoices : invoices;
    const q = search.trim().toLowerCase();
    return sourceList.filter((inv) => {
      const matchesSearch =
        !q ||
        inv.invoice_number.toLowerCase().includes(q) ||
        (inv.customer_snapshot?.name || "").toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" || inv.status === statusFilter;
      const matchesPayment =
        paymentFilter === "all" || inv.payment_status === paymentFilter;
      const matchesFrom = !dateFrom || inv.invoice_date >= dateFrom;
      const matchesTo = !dateTo || inv.invoice_date <= dateTo;
      return (
        matchesSearch &&
        matchesStatus &&
        matchesPayment &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [activeTab, invoices, deletedInvoices, search, statusFilter, paymentFilter, dateFrom, dateTo]);

  const handleDuplicate = async (inv: Invoice) => {
    setBusyId(inv.id);
    try {
      const created = await createInvoice({
        customer_id: inv.customer_id,
        invoice_number: getNextInvoiceNumber(),
        status: "draft",
        invoice_date: toISODate(),
        due_date: inv.due_date,
        place_of_supply: inv.place_of_supply,
        tax_type: inv.tax_type,
        template_slug: inv.template_slug,
        extra_discount: 0,
        notes: inv.notes,
        terms_and_conditions: inv.terms_and_conditions,
        payment_instructions: inv.payment_instructions,
        source: "manual",
        business_snapshot: inv.business_snapshot,
        customer_snapshot: inv.customer_snapshot,
        items: (inv.items || []).map((it) => ({
          description: it.description,
          hsn_sac_code: it.hsn_sac_code,
          quantity: it.quantity,
          unit_price: it.unit_price,
          discount_percent: it.discount_percent,
          gst_rate: it.gst_rate,
        })),
      });
      router.push(`/invoices/${created.id}/edit`);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkPaid = async (inv: Invoice) => {
    const balance = Math.max(0, inv.grand_total - (inv.amount_paid || 0));
    if (balance <= 0) return;
    setBusyId(inv.id);
    try {
      await recordPayment(inv.id, {
        amount: balance,
        payment_date: toISODate(),
        payment_method: "upi",
        notes: "Marked as paid from invoice list",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (inv: Invoice, permanent = false) => {
    const msg = permanent
      ? `Permanently delete ${inv.invoice_number}? This cannot be undone.`
      : `Move ${inv.invoice_number} to Deleted? It will stay in Deleted for 30 days before automatic removal.`;
    if (!window.confirm(msg)) {
      return;
    }
    setBusyId(inv.id);
    try {
      await deleteInvoice(inv.id, permanent);
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (inv: Invoice) => {
    setBusyId(inv.id);
    try {
      await restoreInvoice(inv.id);
    } finally {
      setBusyId(null);
    }
  };

  const [mountTime, setMountTime] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setMountTime(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);

  const getDaysRemaining = (deletedAt?: string | null) => {
    if (!deletedAt || !mountTime) return 30;
    const elapsedDays = Math.floor(
      (mountTime - new Date(deletedAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    return Math.max(0, 30 - elapsedDays);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            All Invoices
          </h1>
          <p className="text-sm text-slate-500">
            Search, filter, download PDFs, duplicate, and track payments.
          </p>
        </div>
        <Link href="/invoices/new" className="w-full sm:w-auto">
          <Button className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            Create Invoice
          </Button>
        </Link>
      </div>

      {/* Active / Deleted Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("active")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === "active"
              ? "bg-[#2563EB] text-white"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          Active ({invoices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("deleted")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === "deleted"
              ? "bg-rose-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Deleted ({deletedInvoices.length})
        </button>
      </div>

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice # or customer..."
              className="pl-10"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="paid">Paid</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="overdue">Overdue</option>
          </Select>
          <Select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
          >
            <option value="all">All Payments</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To date"
            />
          </div>
        </CardContent>
      </Card>

      {/* Invoice List */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <FileText className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">
              No invoices match your filters.
            </p>
            <Link href="/invoices/new">
              <Button size="sm">Create Invoice</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((inv) => {
            const isBusy = busyId === inv.id;
            return (
              <Card
                key={inv.id}
                className="hover:border-slate-300 transition-colors"
              >
                <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="font-bold text-base text-[#0F172A] hover:text-[#2563EB]"
                      >
                        {inv.invoice_number}
                      </Link>
                      <Badge className={getStatusColor(inv.status)}>
                        {getStatusLabel(inv.status)}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-slate-700 truncate">
                      {inv.customer_snapshot?.name || "Unknown Customer"}
                    </p>
                    <p className="text-xs text-slate-400">
                      Issued {formatDate(inv.invoice_date)} · Due{" "}
                      {formatDate(inv.due_date)}
                    </p>
                  </div>

                  <div className="flex flex-col sm:items-end gap-2.5">
                    <div className="flex items-baseline justify-between sm:justify-end gap-3">
                      <span className="text-lg font-bold text-[#0F172A]">
                        {formatCurrency(inv.grand_total)}
                      </span>
                      {inv.amount_paid > 0 && inv.payment_status !== "paid" && (
                        <span className="text-xs text-emerald-700 font-medium">
                          Paid {formatCurrency(inv.amount_paid)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeTab === "deleted" ? (
                        <>
                          <span className="text-[11px] font-medium text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg">
                            Auto-deletes in {getDaysRemaining(inv.deleted_at)}d
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRestore(inv)}
                            disabled={isBusy}
                            className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restore
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDelete(inv, true)}
                            disabled={isBusy}
                            className="text-rose-600 border-rose-200 hover:bg-rose-50"
                            title="Delete Forever"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete Forever
                          </Button>
                        </>
                      ) : (
                        <>
                          <Link href={`/invoices/${inv.id}`}>
                            <Button size="sm" variant="outline">
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Button>
                          </Link>
                          <Link href={`/invoices/${inv.id}/edit`}>
                            <Button size="sm" variant="outline">
                              <Edit className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadInvoicePdf(inv)}
                            title="Download PDF"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDuplicate(inv)}
                            disabled={isBusy}
                            title="Duplicate Invoice"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          {inv.payment_status !== "paid" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleMarkPaid(inv)}
                              disabled={isBusy}
                              className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                              title="Mark as Paid"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Paid
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDelete(inv, false)}
                            disabled={isBusy}
                            className="text-rose-600 border-rose-200 hover:bg-rose-50"
                            title="Move to Deleted (30 days)"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
