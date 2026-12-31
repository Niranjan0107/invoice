"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAppData } from "@/components/providers/AppDataProvider";
import { calculateInvoiceTotals } from "@/lib/invoice-math";
import { addDaysToDate, formatCurrency, toISODate } from "@/lib/utils";
import type {
  AIExtractedInvoice,
  Invoice,
  InvoiceItemInput,
  InvoiceSource,
  TaxType,
  TemplateSlug,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { InvoicePreviewSheet } from "@/components/invoice/InvoicePreviewSheet";

interface InvoiceFormProps {
  initialMode?: "manual" | "ai" | "voice";
  initialPrompt?: string;
  initialCustomerId?: string;
  existingInvoice?: Invoice;
}

type VoiceState = "ready" | "listening" | "processing" | "draft_ready";

const AUTOSAVE_KEY = "invoicely_draft_autosave_v1";

export function InvoiceForm({
  initialMode = "manual",
  initialPrompt = "",
  initialCustomerId = "",
  existingInvoice,
}: InvoiceFormProps) {
  const router = useRouter();
  const {
    business,
    customers,
    products,
    getNextInvoiceNumber,
    createInvoice,
    updateInvoice,
  } = useAppData();

  const [activeSuggestIdx, setActiveSuggestIdx] = useState<number | null>(null);

  const [mode, setMode] = useState<"manual" | "ai" | "voice">(initialMode);
  const [source, setSource] = useState<InvoiceSource>(
    existingInvoice?.source ||
      (initialMode === "ai"
        ? "ai_text"
        : initialMode === "voice"
        ? "ai_voice"
        : "manual")
  );

  // AI & Voice state
  const [aiPrompt, setAiPrompt] = useState(initialPrompt);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>("ready");
  const voiceSupported = useSyncExternalStore(
    () => () => {},
    () => {
      const w = window as unknown as Record<string, unknown>;
      return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
    },
    () => true
  );
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Form state
  const [customInvoiceNumber, setCustomInvoiceNumber] = useState<string | null>(
    existingInvoice?.invoice_number ?? null
  );
  const invoiceNumber = customInvoiceNumber ?? getNextInvoiceNumber();
  const [invoiceDate, setInvoiceDate] = useState(
    existingInvoice?.invoice_date || toISODate()
  );
  const [dueDate, setDueDate] = useState(
    existingInvoice?.due_date ||
      addDaysToDate(toISODate(), business.default_payment_terms || 14)
  );
  const initialCustomer = initialCustomerId && !existingInvoice
    ? customers.find((c) => c.id === initialCustomerId)
    : undefined;

  const [selectedCustomerId, setSelectedCustomerId] = useState(
    existingInvoice?.customer_id || initialCustomerId || ""
  );
  const [customerName, setCustomerName] = useState(
    existingInvoice?.customer_snapshot?.name || initialCustomer?.name || ""
  );
  const [customerEmail, setCustomerEmail] = useState(
    existingInvoice?.customer_snapshot?.email || initialCustomer?.email || ""
  );
  const [customerPhone, setCustomerPhone] = useState(
    existingInvoice?.customer_snapshot?.phone || initialCustomer?.phone || ""
  );
  const [billingAddress, setBillingAddress] = useState(
    existingInvoice?.customer_snapshot?.billing_address ||
      initialCustomer?.billing_address ||
      ""
  );
  const [customerCity, setCustomerCity] = useState(
    existingInvoice?.customer_snapshot?.city || initialCustomer?.city || ""
  );
  const [customerState, setCustomerState] = useState(
    existingInvoice?.customer_snapshot?.state || initialCustomer?.state || ""
  );
  const [customerGstin, setCustomerGstin] = useState(
    existingInvoice?.customer_snapshot?.gstin || initialCustomer?.gstin || ""
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(
    existingInvoice?.place_of_supply ||
      initialCustomer?.state ||
      business.state ||
      ""
  );
  const [taxType, setTaxType] = useState<TaxType>(
    existingInvoice?.tax_type || business.default_tax_type || "cgst_sgst"
  );
  const [customTemplateSlug, setCustomTemplateSlug] = useState<TemplateSlug | null>(
    existingInvoice?.template_slug ?? null
  );
  const templateSlug: TemplateSlug =
    customTemplateSlug ?? business.default_template ?? "classic-blue";
  const setTemplateSlug = (slug: TemplateSlug) => setCustomTemplateSlug(slug);
  const [extraDiscount, setExtraDiscount] = useState(0);
  const [notes, setNotes] = useState(
    existingInvoice?.notes || "Thank you for your business!"
  );
  const [terms, setTerms] = useState(
    existingInvoice?.terms_and_conditions ||
      business.terms_and_conditions ||
      ""
  );
  const [items, setItems] = useState<InvoiceItemInput[]>(
    existingInvoice?.items?.length
      ? existingInvoice.items.map((i) => ({
          description: i.description,
          hsn_sac_code: i.hsn_sac_code || "",
          quantity: i.quantity,
          unit_price: i.unit_price,
          discount_percent: i.discount_percent,
          gst_rate: i.gst_rate,
        }))
      : [
          {
            description: "",
            hsn_sac_code: "",
            quantity: 1,
            unit_price: 0,
            discount_percent: 0,
            gst_rate: business.default_gst_rate ?? 18,
          },
        ]
  );

  // AI Description Generator modal/inline state
  const [expandedItemIdx, setExpandedItemIdx] = useState<number | null>(0);
  const [descHelperIdx, setDescHelperIdx] = useState<number | null>(null);
  const [descDraft, setDescDraft] = useState("");
  const [descLoading, setDescLoading] = useState(false);

  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Autosave draft for new invoices
  useEffect(() => {
    if (existingInvoice) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          AUTOSAVE_KEY,
          JSON.stringify({
            customerName,
            customerEmail,
            customerPhone,
            billingAddress,
            customerGstin,
            placeOfSupply,
            taxType,
            items,
            notes,
          })
        );
      } catch {
        // ignore storage errors
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [
    existingInvoice,
    customerName,
    customerEmail,
    customerPhone,
    billingAddress,
    customerGstin,
    placeOfSupply,
    taxType,
    items,
    notes,
  ]);

  const totals = useMemo(
    () => calculateInvoiceTotals(items, taxType, extraDiscount),
    [items, taxType, extraDiscount]
  );

  const applyCustomer = (custId: string) => {
    setSelectedCustomerId(custId);
    const c = customers.find((x) => x.id === custId);
    if (!c) return;
    setCustomerName(c.name);
    setCustomerEmail(c.email || "");
    setCustomerPhone(c.phone || "");
    setBillingAddress(c.billing_address || "");
    setCustomerCity(c.city || "");
    setCustomerState(c.state || "");
    setCustomerGstin(c.gstin || "");
    if (c.state) {
      setPlaceOfSupply(c.state);
      if (business.state && c.state.toLowerCase() !== business.state.toLowerCase()) {
        setTaxType("igst");
      } else {
        setTaxType("cgst_sgst");
      }
    }
  };

  const applyAIResult = (
    extracted: AIExtractedInvoice,
    origin: "ai_text" | "ai_voice"
  ) => {
    setSource(origin);
    setAiWarnings(extracted.missing_fields || []);
    setAiNote(extracted.confidence_notes || null);

    if (extracted.customer?.name) {
      setCustomerName(extracted.customer.name);
      // Match existing customer if name matches
      const match = customers.find(
        (c) => c.name.toLowerCase() === extracted.customer.name?.toLowerCase()
      );
      if (match) {
        applyCustomer(match.id);
      }
    }
    if (extracted.customer?.email) setCustomerEmail(extracted.customer.email);
    if (extracted.customer?.phone) setCustomerPhone(extracted.customer.phone);
    if (extracted.customer?.billing_address)
      setBillingAddress(extracted.customer.billing_address);
    if (extracted.customer?.gstin) setCustomerGstin(extracted.customer.gstin);
    if (extracted.customer?.place_of_supply)
      setPlaceOfSupply(extracted.customer.place_of_supply);

    const taxRate =
      extracted.tax_rate_mentioned !== null &&
      extracted.tax_rate_mentioned !== undefined
        ? extracted.tax_rate_mentioned
        : business.default_gst_rate;

    if (extracted.tax_type_mentioned) {
      setTaxType(extracted.tax_type_mentioned);
    } else if (extracted.tax_rate_mentioned === 0) {
      setTaxType("none");
    }

    if (extracted.items && extracted.items.length > 0) {
      setItems(
        extracted.items.map((it) => ({
          description: it.description,
          hsn_sac_code: it.hsn_sac_code || "",
          quantity: Number(it.quantity) || 1,
          unit_price: Number(it.unit_price) || 0,
          discount_percent: Number(it.discount_percent) || 0,
          gst_rate:
            it.gst_rate !== null && it.gst_rate !== undefined
              ? Number(it.gst_rate)
              : taxRate,
        }))
      );
    }
    if (extracted.notes) setNotes(extracted.notes);
  };

  const handleParseAI = async (
    textToParse: string,
    origin: "ai_text" | "ai_voice" = "ai_text"
  ) => {
    if (!textToParse.trim()) {
      setError("Please enter or speak invoice details first.");
      return;
    }
    setAiLoading(true);
    setError(null);
    if (origin === "ai_voice") setVoiceState("processing");

    try {
      const res = await fetch("/api/ai/parse-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToParse,
          mode: origin === "ai_voice" ? "voice" : "text",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to parse invoice");
      applyAIResult(json.extracted, origin);
      if (origin === "ai_voice") setVoiceState("draft_ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI extraction failed");
      if (origin === "ai_voice") setVoiceState("ready");
    } finally {
      setAiLoading(false);
    }
  };

  // Auto-run AI if initialPrompt is provided from Dashboard
  useEffect(() => {
    if (!initialPrompt || initialMode !== "ai") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/ai/parse-invoice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: initialPrompt, mode: "text" }),
        });
        const json = await res.json();
        if (!cancelled && res.ok && json.extracted) {
          applyAIResult(json.extracted, "ai_text");
        }
      } catch {
        // ignore initial auto-parse failure
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleVoiceRecording = () => {
    if (voiceState === "listening" && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;

    let finalTranscript = "";
    rec.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript + " ";
      }
      finalTranscript = combined.trim();
      setAiPrompt(finalTranscript);
    };

    rec.onerror = () => {
      setVoiceState("ready");
    };

    rec.onend = () => {
      if (finalTranscript.trim()) {
        handleParseAI(finalTranscript.trim(), "ai_voice");
      } else {
        setVoiceState("ready");
      }
    };

    recognitionRef.current = rec;
    setVoiceState("listening");
    rec.start();
  };

  const handleGenerateDescription = async (idx: number) => {
    const title = items[idx]?.description?.trim();
    if (!title) {
      setError("Enter a short service/product name first to expand with AI.");
      return;
    }
    setDescHelperIdx(idx);
    setDescLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/describe-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate description");
      setDescDraft(json.description);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI description failed");
      setDescHelperIdx(null);
    } finally {
      setDescLoading(false);
    }
  };

  const updateItem = (idx: number, field: keyof InvoiceItemInput, val: string | number) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it))
    );
  };

  const addItem = () => {
    setItems((prev) => {
      const next = [
        ...prev,
        {
          description: "",
          hsn_sac_code: "",
          quantity: 1,
          unit_price: 0,
          discount_percent: 0,
          gst_rate: business.default_gst_rate ?? 18,
        },
      ];
      setExpandedItemIdx(next.length - 1);
      return next;
    });
  };

  const removeItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
    setExpandedItemIdx((cur) => {
      if (cur === null) return null;
      if (cur === idx) return Math.max(0, idx - 1);
      if (cur > idx) return cur - 1;
      return cur;
    });
  };

  const previewInvoiceObject: Invoice = {
    id: existingInvoice?.id || "preview",
    user_id: "preview",
    business_id: business.id,
    customer_id: selectedCustomerId || null,
    invoice_number: invoiceNumber,
    status: existingInvoice?.status || "sent",
    payment_status: existingInvoice?.payment_status || "unpaid",
    invoice_date: invoiceDate,
    due_date: dueDate,
    place_of_supply: placeOfSupply,
    tax_type: taxType,
    template_slug: templateSlug,
    subtotal: totals.subtotal,
    discount_amount: totals.discount_amount,
    taxable_amount: totals.taxable_amount,
    cgst_amount: totals.cgst_amount,
    sgst_amount: totals.sgst_amount,
    igst_amount: totals.igst_amount,
    total_tax: totals.total_tax,
    grand_total: totals.grand_total,
    amount_paid: existingInvoice?.amount_paid || 0,
    amount_in_words: totals.amount_in_words,
    notes,
    terms_and_conditions: terms,
    payment_instructions: "Pay via UPI or NEFT/IMPS to the bank details below.",
    share_token: existingInvoice?.share_token || "preview",
    pdf_url: null,
    business_snapshot: {
      business_name: business.business_name,
      logo_url: business.logo_url,
      address: business.address,
      city: business.city,
      state: business.state,
      state_code: business.state_code,
      pincode: business.pincode,
      phone: business.phone,
      email: business.email,
      gstin: business.gstin,
      bank_name: business.bank_name,
      account_number: business.account_number,
      ifsc_code: business.ifsc_code,
      account_holder_name: business.account_holder_name,
      upi_id: business.upi_id,
      accent_color:
        existingInvoice?.business_snapshot?.accent_color ||
        business.default_accent_color ||
        "#2563EB",
    },
    customer_snapshot: {
      name: customerName || "Customer Name",
      email: customerEmail || null,
      phone: customerPhone || null,
      billing_address: billingAddress || null,
      city: customerCity || null,
      state: customerState || null,
      gstin: customerGstin || null,
    },
    source,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    items: totals.items,
  };

  const handleSaveInvoice = async (targetStatus: "draft" | "sent") => {
    setError(null);
    if (!customerName.trim()) {
      setError("Customer name is required.");
      return;
    }
    if (items.some((i) => !i.description.trim())) {
      setError("Every line item must have a description.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        customer_id: selectedCustomerId || null,
        invoice_number: invoiceNumber.trim(),
        status: targetStatus,
        invoice_date: invoiceDate,
        due_date: dueDate,
        place_of_supply: placeOfSupply || null,
        tax_type: taxType,
        template_slug: templateSlug,
        extra_discount: extraDiscount,
        notes: notes || null,
        terms_and_conditions: terms || null,
        payment_instructions: "Pay via UPI or NEFT/IMPS to the bank details below.",
        source,
        business_snapshot: previewInvoiceObject.business_snapshot,
        customer_snapshot: previewInvoiceObject.customer_snapshot,
        items,
      };

      const saved = existingInvoice
        ? await updateInvoice(existingInvoice.id, payload)
        : await createInvoice(payload);

      localStorage.removeItem(AUTOSAVE_KEY);
      router.push(`/invoices/${saved.id}?created=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save invoice");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-20">
      {/* Mode Switcher */}
      {!existingInvoice && (
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-200/70 max-w-md">
          {[
            { id: "manual", label: "Manual", icon: FileText },
            { id: "ai", label: "AI Text", icon: Sparkles },
            { id: "voice", label: "AI Voice", icon: Mic },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id as "manual" | "ai" | "voice")}
                className={`flex items-center justify-center gap-1.5 h-10 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-white text-[#2563EB] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* AI Text Assistant */}
      {mode === "ai" && !existingInvoice && (
        <Card className="border-blue-200 bg-gradient-to-br from-blue-50/70 to-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-[#2563EB]" />
              AI Text-to-Invoice Assistant
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. Create an invoice for Rahul Sharma. Website development ₹25,000, SEO services ₹5,000 and hosting ₹3,000. Apply GST 18%."
              rows={3}
              className="bg-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setAiPrompt(
                    "Create an invoice for Rahul Sharma. Website development ₹25,000, SEO services ₹5,000 and hosting ₹3,000. Apply GST 18%."
                  )
                }
                className="text-xs text-[#2563EB] hover:underline cursor-pointer"
              >
                Try sample prompt
              </button>
              <Button
                type="button"
                onClick={() => handleParseAI(aiPrompt, "ai_text")}
                disabled={aiLoading}
              >
                {aiLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Extract Invoice Draft
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* AI Voice Assistant */}
      {mode === "voice" && !existingInvoice && (
        <Card className="border-blue-200 bg-gradient-to-br from-blue-50/70 to-white">
          <CardContent className="p-6 text-center space-y-4">
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={toggleVoiceRecording}
                disabled={!voiceSupported || voiceState === "processing"}
                className={`h-20 w-20 rounded-full flex items-center justify-center text-white shadow-lg transition-all cursor-pointer ${
                  voiceState === "listening"
                    ? "bg-rose-600 animate-pulse shadow-rose-500/30 scale-105"
                    : "bg-[#2563EB] hover:bg-blue-700 shadow-blue-600/30"
                }`}
              >
                {voiceState === "listening" ? (
                  <MicOff className="h-8 w-8" />
                ) : voiceState === "processing" ? (
                  <Loader2 className="h-8 w-8 animate-spin" />
                ) : (
                  <Mic className="h-8 w-8" />
                )}
              </button>

              <div>
                <div className="text-sm font-semibold text-[#0F172A]">
                  {voiceState === "ready" && "Ready to record"}
                  {voiceState === "listening" && "Listening... speak clearly"}
                  {voiceState === "processing" && "Processing voice into invoice..."}
                  {voiceState === "draft_ready" && "Invoice draft ready — review below"}
                </div>
                <p className="text-xs text-slate-500 mt-0.5 max-w-md mx-auto">
                  Try saying: &ldquo;Create an invoice for Amit Enterprises. Website development twenty-five thousand rupees and maintenance five thousand rupees.&rdquo;
                </p>
              </div>
            </div>

            {!voiceSupported && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                Speech recognition is not supported in this browser. Type your voice note below as a fallback:
              </div>
            )}

            <div className="text-left space-y-2">
              <Label>Recognized / Fallback Text</Label>
              <div className="flex gap-2">
                <Input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Spoken text appears here..."
                />
                <Button
                  type="button"
                  onClick={() => handleParseAI(aiPrompt, "ai_voice")}
                  disabled={aiLoading || !aiPrompt.trim()}
                >
                  Parse
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* AI Warnings / Missing Fields */}
      {(aiWarnings.length > 0 || aiNote) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Review AI Draft Before Saving
          </div>
          {aiWarnings.length > 0 && (
            <p>Missing details (not invented): {aiWarnings.join(", ")}</p>
          )}
          {aiNote && <p className="text-amber-800">{aiNote}</p>}
        </div>
      )}

      {/* Preview Toggle */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
          {showPreview ? "A4 Invoice Preview" : "Invoice Details"}
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowPreview((v) => !v)}
        >
          <Eye className="h-4 w-4" />
          {showPreview ? "Back to Editor" : "Preview A4"}
        </Button>
      </div>

      {showPreview ? (
        <InvoicePreviewSheet invoice={previewInvoiceObject} />
      ) : (
        <div className="space-y-5">
          {/* Metadata */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label>Invoice Number *</Label>
                  <Input
                    value={invoiceNumber}
                    onChange={(e) => setCustomInvoiceNumber(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label>Invoice Date *</Label>
                  <Input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label>Due Date *</Label>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label>Template</Label>
                  <Select
                    value={templateSlug}
                    onChange={(e) => setTemplateSlug(e.target.value as TemplateSlug)}
                  >
                    <option value="classic-blue">Classic Split</option>
                    <option value="modern-minimal">Modern Minimal</option>
                    <option value="executive-navy">Executive Banner</option>
                    <option value="compact-gst">Compact GST Pro</option>
                    <option value="creative-sidebar">Creative Accent</option>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Customer */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Customer Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {customers.length > 0 && (
                <div>
                  <Label>Select Saved Customer (Optional)</Label>
                  <Select
                    value={selectedCustomerId}
                    onChange={(e) => applyCustomer(e.target.value)}
                  >
                    <option value="">-- Enter manually or choose saved --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.gstin ? `(${c.gstin})` : ""}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Customer Name *</Label>
                  <Input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Rahul Sharma / Acme Pvt Ltd"
                    required
                  />
                </div>
                <div>
                  <Label>Customer GSTIN (Optional)</Label>
                  <Input
                    value={customerGstin}
                    onChange={(e) =>
                      setCustomerGstin(e.target.value.toUpperCase())
                    }
                    placeholder="27AABCS9876E1Z2"
                  />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Billing Address</Label>
                  <Input
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Place of Supply</Label>
                    <Input
                      value={placeOfSupply}
                      onChange={(e) => setPlaceOfSupply(e.target.value)}
                      placeholder="Karnataka"
                    />
                  </div>
                  <div>
                    <Label>Tax Type</Label>
                    <Select
                      value={taxType}
                      onChange={(e) => setTaxType(e.target.value as TaxType)}
                    >
                      <option value="cgst_sgst">CGST + SGST</option>
                      <option value="igst">IGST</option>
                      <option value="none">No GST</option>
                    </Select>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Line Items */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3 gap-2">
              <CardTitle>Products & Services</CardTitle>
              <Link
                href="/products"
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Manage Catalog
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((item, idx) => {
                const isExpanded = expandedItemIdx === idx;
                const lineCalc = totals.items[idx];
                if (!isExpanded) {
                  return (
                    <div
                      key={idx}
                      onClick={() => setExpandedItemIdx(idx)}
                      className="rounded-2xl border border-slate-200 bg-white hover:border-[#2563EB]/50 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-400">
                            #{idx + 1}
                          </span>
                          <span className="text-sm font-semibold text-[#0F172A] truncate">
                            {item.description.trim() || "Untitled Item"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Qty {item.quantity} × {formatCurrency(item.unit_price)}
                          {taxType !== "none" ? ` · GST ${item.gst_rate}%` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-bold text-[#2563EB]">
                          {formatCurrency(lineCalc?.line_total ?? 0)}
                        </span>
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeItem(idx);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                <div
                  key={idx}
                  className="rounded-2xl border border-blue-200/80 bg-slate-50/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                      Item #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedItemIdx(null)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Collapse
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 relative">
                      <div className="flex items-center justify-between mb-1">
                        <Label className="mb-0">Description *</Label>
                        <button
                          type="button"
                          onClick={() => handleGenerateDescription(idx)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />
                          AI Enhance
                        </button>
                      </div>
                      <Textarea
                        value={item.description}
                        onFocus={() => setActiveSuggestIdx(idx)}
                        onBlur={() =>
                          setTimeout(() => setActiveSuggestIdx((cur) => (cur === idx ? null : cur)), 150)
                        }
                        onChange={(e) => {
                          updateItem(idx, "description", e.target.value);
                          setActiveSuggestIdx(idx);
                        }}
                        placeholder="Type to search saved items or enter description..."
                        rows={2}
                        className="bg-white"
                      />
                      {activeSuggestIdx === idx && products.length === 0 && (
                        <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg px-3.5 py-2.5 text-xs text-slate-500 flex items-center justify-between gap-2">
                          <span>No saved services/products yet.</span>
                          <Link
                            href="/products"
                            className="font-semibold text-[#2563EB] hover:underline shrink-0"
                          >
                            + Add Services
                          </Link>
                        </div>
                      )}
                      {activeSuggestIdx === idx && products.length > 0 && (() => {
                        const q = item.description.trim().toLowerCase();
                        const matches = products
                          .filter(
                            (p) =>
                              !q ||
                              p.name.toLowerCase().includes(q) ||
                              (p.description && p.description.toLowerCase().includes(q)) ||
                              (p.hsn_sac_code && p.hsn_sac_code.toLowerCase().includes(q))
                          )
                          .slice(0, 6);
                        if (matches.length === 0) return null;
                        return (
                          <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden max-h-56 overflow-y-auto">
                            {matches.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setItems((prev) =>
                                    prev.map((it, i) =>
                                      i === idx
                                        ? {
                                            ...it,
                                            description: p.description || p.name,
                                            hsn_sac_code: p.hsn_sac_code || "",
                                            unit_price: Number(p.unit_price) || 0,
                                            gst_rate: Number(p.gst_rate) ?? 18,
                                            discount_percent: Number(p.discount_percent) || 0,
                                          }
                                        : it
                                    )
                                  );
                                  setActiveSuggestIdx(null);
                                }}
                                className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 border-b last:border-b-0 border-slate-100 flex items-center justify-between gap-3 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[#0F172A] truncate">
                                    {p.name}
                                  </div>
                                  {p.description && (
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {p.description}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-xs font-bold text-[#2563EB]">
                                    {formatCurrency(Number(p.unit_price))}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    GST {p.gst_rate}%
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="p-2 mt-5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* AI Description Generator Inline Panel */}
                  {descHelperIdx === idx && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 space-y-2">
                      <div className="text-xs font-semibold text-[#0F172A] flex items-center justify-between">
                        <span>AI Generated Description</span>
                        {descLoading && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                        )}
                      </div>
                      <Textarea
                        value={descDraft}
                        onChange={(e) => setDescDraft(e.target.value)}
                        rows={2}
                        className="bg-white text-xs"
                      />
                      <div className="flex flex-wrap gap-2 justify-end">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setDescHelperIdx(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleGenerateDescription(idx)}
                          disabled={descLoading}
                        >
                          <RefreshCw className="h-3 w-3" />
                          Regenerate
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            updateItem(idx, "description", descDraft);
                            setDescHelperIdx(null);
                          }}
                        >
                          <Check className="h-3 w-3" />
                          Use Description
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <Label>HSN/SAC</Label>
                      <Input
                        value={item.hsn_sac_code || ""}
                        onChange={(e) =>
                          updateItem(idx, "hsn_sac_code", e.target.value)
                        }
                        placeholder="998314"
                        className="bg-white"
                      />
                    </div>
                    <div>
                      <Label>Qty</Label>
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(idx, "quantity", Number(e.target.value))
                        }
                        className="bg-white"
                      />
                    </div>
                    <div>
                      <Label>Unit Price (₹)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) =>
                          updateItem(idx, "unit_price", Number(e.target.value))
                        }
                        className="bg-white"
                      />
                    </div>
                    <div>
                      <Label>Disc (%)</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={item.discount_percent}
                        onChange={(e) =>
                          updateItem(
                            idx,
                            "discount_percent",
                            Number(e.target.value)
                          )
                        }
                        className="bg-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <Label>GST (%)</Label>
                      <Select
                        value={String(item.gst_rate)}
                        disabled={taxType === "none"}
                        onChange={(e) =>
                          updateItem(idx, "gst_rate", Number(e.target.value))
                        }
                        className="bg-white"
                      >
                        <option value="0">0%</option>
                        <option value="5">5%</option>
                        <option value="12">12%</option>
                        <option value="18">18%</option>
                        <option value="28">28%</option>
                      </Select>
                    </div>
                  </div>
                </div>
                );
              })}

              <Button
                type="button"
                variant="outline"
                onClick={addItem}
                className="w-full border-dashed border-slate-300 text-[#2563EB] hover:bg-blue-50/50 hover:border-[#2563EB]"
              >
                <Plus className="h-4 w-4" />
                Add New Item
              </Button>
            </CardContent>
          </Card>

          {/* Summary & Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardContent className="p-5 space-y-4">
                <div>
                  <Label>Extra Invoice Discount (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={extraDiscount}
                    onChange={(e) =>
                      setExtraDiscount(Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                </div>
                <div>
                  <Label>Notes</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                  />
                </div>
                <div>
                  <Label>Terms & Conditions</Label>
                  <Textarea
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-50/70">
              <CardHeader className="pb-2">
                <CardTitle>Tax & Total Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(totals.subtotal)}</span>
                </div>
                {totals.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount</span>
                    <span>-{formatCurrency(totals.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Taxable Amount</span>
                  <span>{formatCurrency(totals.taxable_amount)}</span>
                </div>
                {taxType === "cgst_sgst" && (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>CGST</span>
                      <span>{formatCurrency(totals.cgst_amount)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>SGST</span>
                      <span>{formatCurrency(totals.sgst_amount)}</span>
                    </div>
                  </>
                )}
                {taxType === "igst" && (
                  <div className="flex justify-between text-slate-600">
                    <span>IGST</span>
                    <span>{formatCurrency(totals.igst_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-lg text-[#0F172A] pt-3 border-t border-slate-200">
                  <span>Grand Total</span>
                  <span className="text-[#2563EB]">
                    {formatCurrency(totals.grand_total)}
                  </span>
                </div>
                <p className="text-xs text-slate-500 pt-1">
                  <span className="font-semibold">In Words: </span>
                  {totals.amount_in_words}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-20 lg:bottom-4 z-20 bg-white/95 backdrop-blur border border-slate-200 rounded-2xl p-3 shadow-lg flex items-center justify-between gap-3">
        <div className="hidden sm:block">
          <div className="text-xs text-slate-500">Grand Total</div>
          <div className="font-bold text-base text-[#0F172A]">
            {formatCurrency(totals.grand_total)}
          </div>
        </div>
        <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleSaveInvoice("draft")}
            disabled={saving}
            className="flex-1 sm:flex-initial"
          >
            Save Draft
          </Button>
          <Button
            type="button"
            onClick={() => handleSaveInvoice("sent")}
            disabled={saving}
            className="flex-1 sm:flex-initial"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {existingInvoice ? "Update Invoice" : "Generate Invoice"}
          </Button>
        </div>
      </div>
    </div>
  );
}
