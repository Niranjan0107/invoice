"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  Users,
  Sparkles,
  Settings,
  LogOut,
  Plus,
  Home,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppData } from "@/components/providers/AppDataProvider";

const DESKTOP_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/invoices/new", label: "Create Invoice", icon: PlusCircle },
  { href: "/invoices", label: "All Invoices", icon: FileText },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/products", label: "Products & Services", icon: Package },
  { href: "/assistant", label: "AI Assistant", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isDemo, userEmail, business, signOut } = useAppData();

  const isActive = (href: string) => {
    if (href === "/invoices" && pathname.startsWith("/invoices/new")) {
      return false;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0F172A] text-white border-r border-slate-800">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800/80">
          <div className="h-9 w-9 rounded-xl bg-[#2563EB] flex items-center justify-center font-bold text-white shadow-sm">
            I
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base tracking-tight truncate">
              Invoicely AI
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {business.business_name}
            </div>
          </div>
        </div>

        <div className="p-4">
          <Link
            href="/invoices/new"
            className="flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white font-semibold text-sm shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create New Invoice
          </Link>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors",
                  active
                    ? "bg-white/10 text-white"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                )}
              >
                <Icon className={cn("h-4 w-4", active && "text-blue-400")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          {isDemo && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/30 px-3 py-2 text-xs text-amber-200">
              Demo Mode active — data saved locally in your browser.
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-200 truncate">
                {userEmail || "Account"}
              </p>
              <p className="text-[11px] text-slate-400">
                {isDemo ? "Demo Workspace" : "Supabase Synced"}
              </p>
            </div>
            <button
              onClick={signOut}
              title="Sign out"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Sticky Top Header */}
        <header className="no-print lg:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-slate-200 px-4 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#2563EB] flex items-center justify-center font-bold text-white text-sm">
              I
            </div>
            <span className="font-bold text-[#0F172A] tracking-tight">
              Invoicely AI
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {isDemo && (
              <span className="text-[10px] font-semibold uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                Demo
              </span>
            )}
            <Link
              href="/products"
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-colors",
                pathname.startsWith("/products")
                  ? "bg-blue-50 text-[#2563EB] border-blue-200"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              )}
              title="Products & Services"
            >
              <Package className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Services</span>
            </Link>
            <Link
              href="/assistant"
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                pathname.startsWith("/assistant")
                  ? "bg-blue-50 text-[#2563EB] border-blue-200"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              )}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
              AI
            </Link>
            <button
              onClick={signOut}
              aria-label="Sign out"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 pb-24 lg:pb-10 px-4 sm:px-6 lg:px-8 py-5 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-2 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 items-center h-16 max-w-md mx-auto">
          <Link
            href="/dashboard"
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium py-1",
              isActive("/dashboard") ? "text-[#2563EB]" : "text-slate-500"
            )}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </Link>

          <Link
            href="/invoices"
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium py-1",
              isActive("/invoices") ? "text-[#2563EB]" : "text-slate-500"
            )}
          >
            <FileText className="h-5 w-5" />
            <span>Invoices</span>
          </Link>

          <div className="flex justify-center">
            <Link
              href="/invoices/new"
              className="flex flex-col items-center justify-center -mt-5"
            >
              <span className="h-12 w-12 rounded-2xl bg-[#2563EB] text-white shadow-lg shadow-blue-600/30 flex items-center justify-center active:scale-95 transition-transform">
                <Plus className="h-6 w-6" />
              </span>
              <span className="text-[11px] font-semibold text-[#2563EB] mt-0.5">
                Create
              </span>
            </Link>
          </div>

          <Link
            href="/customers"
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium py-1",
              isActive("/customers") ? "text-[#2563EB]" : "text-slate-500"
            )}
          >
            <Users className="h-5 w-5" />
            <span>Customers</span>
          </Link>

          <Link
            href="/settings"
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium py-1",
              isActive("/settings") ? "text-[#2563EB]" : "text-slate-500"
            )}
          >
            <Settings className="h-5 w-5" />
            <span>Settings</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
