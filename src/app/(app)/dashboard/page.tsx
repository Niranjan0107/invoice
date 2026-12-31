"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileText,
  IndianRupee,
  Mic,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { useAppData } from "@/components/providers/AppDataProvider";
import {
  cn,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getStatusColor,
  getStatusLabel,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function DashboardPage() {
  const router = useRouter();
  const { invoices, customers, loading } = useAppData();
  const [quickPrompt, setQuickPrompt] = useState("");

  const stats = useMemo(() => {
    let totalInvoiced = 0;
    let totalPaid = 0;
    let pendingAmount = 0;
    let overdueAmount = 0;
    let overdueCount = 0;

    const statusCounts: Record<string, number> = {
      draft: 0,
      sent: 0,
      paid: 0,
      partially_paid: 0,
      overdue: 0,
    };

    const today = new Date().toISOString().split("T")[0];

    for (const inv of invoices) {
      const grand = Number(inv.grand_total) || 0;
      const paid = Number(inv.amount_paid) || 0;
      const balance = Math.max(0, grand - paid);

      if (inv.status !== "draft") {
        totalInvoiced += grand;
        totalPaid += paid;
        pendingAmount += balance;
      }

      const isOverdue =
        inv.status === "overdue" ||
        (inv.status !== "paid" && inv.status !== "draft" && inv.due_date < today && balance > 0);

      if (isOverdue) {
        overdueAmount += balance;
        overdueCount += 1;
      }

      const key = isOverdue ? "overdue" : inv.status;
      statusCounts[key] = (statusCounts[key] || 0) + 1;
    }

    return {
      totalInvoiced,
      totalPaid,
      pendingAmount,
      overdueAmount,
      overdueCount,
      statusCounts,
    };
  }, [invoices]);

  const monthlyData = useMemo(() => {
    const months: { label: string; key: string; invoiced: number; paid: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-IN", { month: "short" });
      months.push({ label, key, invoiced: 0, paid: 0 });
    }

    for (const inv of invoices) {
      if (inv.status === "draft") continue;
      const key = inv.invoice_date.slice(0, 7);
      const bucket = months.find((m) => m.key === key);
      if (bucket) {
        bucket.invoiced += Number(inv.grand_total) || 0;
        bucket.paid += Number(inv.amount_paid) || 0;
      }
    }

    const maxVal = Math.max(1, ...months.map((m) => m.invoiced));
    return { months, maxVal };
  }, [invoices]);

  const handleQuickAI = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickPrompt.trim();
    if (!q) {
      router.push("/invoices/new?mode=ai");
      return;
    }
    router.push(`/invoices/new?mode=ai&prompt=${encodeURIComponent(q)}`);
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Prominent CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Track revenue, pending payments, and create invoices in seconds.
          </p>
        </div>

        <Link href="/invoices/new" className="w-full sm:w-auto">
          <Button size="lg" className="w-full sm:w-auto shadow-md shadow-blue-600/20">
            <Plus className="h-5 w-5" />
            Create New Invoice
          </Button>
        </Link>
      </div>

      {/* Quick AI Invoice Input */}
      <Card className="border-blue-200/80 bg-gradient-to-r from-blue-50/80 via-white to-slate-50">
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={handleQuickAI} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Sparkles className="h-4 w-4 text-[#2563EB] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Describe your invoice or speak to create one..."
                className="pl-10 bg-white border-blue-200/80"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1 sm:flex-initial">
                <Sparkles className="h-4 w-4" />
                Generate
              </Button>
              <Link href="/invoices/new?mode=voice">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  title="Voice to Invoice"
                  className="border-blue-200 text-[#2563EB]"
                >
                  <Mic className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
              <span>Total Invoiced</span>
              <IndianRupee className="h-4 w-4 text-[#2563EB]" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-[#0F172A]">
              {formatCompactCurrency(stats.totalInvoiced)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 truncate">
              {formatCurrency(stats.totalInvoiced)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
              <span>Total Paid</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-emerald-700">
              {formatCompactCurrency(stats.totalPaid)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 truncate">
              {formatCurrency(stats.totalPaid)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
              <span>Pending</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-amber-700">
              {formatCompactCurrency(stats.pendingAmount)}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 truncate">
              {formatCurrency(stats.pendingAmount)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
              <span>Overdue</span>
              <AlertCircle className="h-4 w-4 text-rose-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-rose-700">
              {stats.overdueCount}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 truncate">
              {formatCurrency(stats.overdueAmount)}
            </p>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
              <span>Customers</span>
              <Users className="h-4 w-4 text-[#2563EB]" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-[#0F172A]">
              {customers.length}
            </div>
            <Link
              href="/customers"
              className="text-[11px] text-[#2563EB] hover:underline mt-1 inline-flex items-center gap-0.5"
            >
              Manage customers <ArrowUpRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Chart + Status Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle>Monthly Revenue (Last 6 Months)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-52 flex items-end justify-between gap-2 sm:gap-4 pt-6">
              {monthlyData.months.map((m) => {
                const invHeight = Math.max(
                  6,
                  Math.round((m.invoiced / monthlyData.maxVal) * 140)
                );
                const paidHeight = Math.max(
                  m.paid > 0 ? 6 : 0,
                  Math.round((m.paid / monthlyData.maxVal) * 140)
                );
                return (
                  <div
                    key={m.key}
                    className="flex-1 flex flex-col items-center gap-2 min-w-0"
                  >
                    <div className="w-full flex items-end justify-center gap-1 h-36">
                      <div
                        title={`Invoiced: ${formatCurrency(m.invoiced)}`}
                        style={{ height: `${invHeight}px` }}
                        className="w-3 sm:w-5 rounded-t-md bg-blue-200 transition-all"
                      />
                      <div
                        title={`Paid: ${formatCurrency(m.paid)}`}
                        style={{ height: `${paidHeight}px` }}
                        className="w-3 sm:w-5 rounded-t-md bg-[#2563EB] transition-all"
                      />
                    </div>
                    <span className="text-xs font-medium text-slate-600">
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center gap-5 text-xs text-slate-500 border-t border-slate-100 pt-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-200" /> Invoiced
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" /> Paid
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Invoice Status Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            {[
              { key: "paid", label: "Paid", bar: "bg-emerald-500" },
              { key: "sent", label: "Sent", bar: "bg-blue-500" },
              { key: "partially_paid", label: "Partially Paid", bar: "bg-amber-500" },
              { key: "overdue", label: "Overdue", bar: "bg-rose-500" },
              { key: "draft", label: "Draft", bar: "bg-slate-400" },
            ].map((item) => {
              const count = stats.statusCounts[item.key] || 0;
              const pct =
                invoices.length > 0 ? Math.round((count / invoices.length) * 100) : 0;
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="text-slate-500">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", item.bar)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Recent Invoices */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Invoices</CardTitle>
          <Link
            href="/invoices"
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <FileText className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">
                No invoices yet. Create your first invoice in seconds!
              </p>
              <Link href="/invoices/new">
                <Button size="sm">Create Invoice</Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {invoices.slice(0, 5).map((inv) => (
                <Link
                  key={inv.id}
                  href={`/invoices/${inv.id}`}
                  className="flex items-center justify-between gap-3 py-3.5 hover:bg-slate-50/80 -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#0F172A]">
                        {inv.invoice_number}
                      </span>
                      <Badge className={getStatusColor(inv.status)}>
                        {getStatusLabel(inv.status)}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {inv.customer_snapshot?.name || "Unknown Customer"} ·{" "}
                      {formatDate(inv.invoice_date)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-sm text-[#0F172A]">
                      {formatCurrency(inv.grand_total)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Due {formatDate(inv.due_date)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
