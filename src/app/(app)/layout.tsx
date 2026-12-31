import React, { Suspense } from "react";
import { AppDataProvider } from "@/components/providers/AppDataProvider";
import { AppShell } from "@/components/layout/AppShell";

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppDataProvider>
      <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
        <AppShell>{children}</AppShell>
      </Suspense>
    </AppDataProvider>
  );
}
