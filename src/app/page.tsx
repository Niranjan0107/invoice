import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Mic,
  Share2,
  Sparkles,
  Zap,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-bold">
              I
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight block leading-none">
                Invoicely AI
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                by Cloud1 Web Solutions
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-2"
            >
              Sign in
            </Link>
            <Link
              href="/login?demo=1"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 shadow-sm transition-colors"
            >
              Launch App
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-100 px-3.5 py-1.5 text-xs font-semibold text-[#2563EB] mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Mobile-First GST Invoicing
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#0F172A] max-w-3xl mx-auto leading-[1.12]">
            Create & share professional invoices in{" "}
            <span className="text-[#2563EB]">10 seconds</span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
            Speak, type naturally, or use our fast mobile form. Invoicely AI
            calculates CGST, SGST, and IGST deterministically, renders crisp A4
            PDFs, and lets you share via WhatsApp, Email, or native mobile share.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login?demo=1"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold px-6 h-12 shadow-md shadow-blue-600/20 transition-all"
            >
              <Zap className="h-4 w-4" />
              Try Interactive Demo
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold px-6 h-12 transition-colors"
            >
              Sign in with Supabase
            </Link>
          </div>

          {/* Feature Grid */}
          <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
            {[
              {
                icon: Sparkles,
                title: "AI Text-to-Invoice",
                desc: "Describe items, prices & GST in plain English and get a structured invoice draft.",
              },
              {
                icon: Mic,
                title: "Voice-to-Invoice",
                desc: "Tap the mic and speak naturally on mobile—hands-free drafting in seconds.",
              },
              {
                icon: FileText,
                title: "GST & A4 PDF Ready",
                desc: "Reliable code-based CGST/SGST/IGST math, Amount in Words, and 3 PDF templates.",
              },
              {
                icon: Share2,
                title: "Instant WhatsApp Share",
                desc: "One-tap PDF download, Web Share API file sharing, email, and payment tracking.",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5"
                >
                  <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3.5">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-[#0F172A] mb-1">{f.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Server-validated GST totals
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Immutable invoice snapshots
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              AI Business Assistant & Reminders
            </span>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100 py-6 text-center text-xs text-slate-500">
        Powered by <span className="font-semibold text-[#0F172A]">Cloud1 Web Solutions</span> · Invoicely AI
      </footer>
    </div>
  );
}
