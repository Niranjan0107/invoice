"use client";

import React, { useState } from "react";
import { Building2, Check, Loader2, Upload } from "lucide-react";
import { useAppData } from "@/components/providers/AppDataProvider";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TaxType, TemplateSlug } from "@/types/database";

export default function SettingsPage() {
  const { business, saveBusiness, isDemo } = useAppData();
  const [overrides, setOverrides] = useState<Partial<typeof business>>({});
  const form = { ...business, ...overrides };
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (field: string, value: string | number) => {
    setOverrides((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError("Logo image must be under 2 MB.");
      return;
    }

    setUploadingLogo(true);
    setError(null);
    try {
      if (isDemo || !isSupabaseConfigured()) {
        const reader = new FileReader();
        reader.onload = () => {
          handleChange("logo_url", String(reader.result || ""));
          setUploadingLogo(false);
        };
        reader.readAsDataURL(file);
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/logo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("business-assets")
        .upload(path, file, { upsert: true });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage
        .from("business-assets")
        .getPublicUrl(path);
      handleChange("logo_url", pub.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo upload failed");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await saveBusiness(form);
      setSavedMsg("Business settings saved successfully.");
      setTimeout(() => setSavedMsg(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Business Settings
        </h1>
        <p className="text-sm text-slate-500">
          Configure your company details, GSTIN, bank/UPI info, and default invoice preferences.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#2563EB]" />
              Business Profile & Logo
            </CardTitle>
            <CardDescription>
              Saved as a snapshot on every finalized invoice so past invoices never change.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="h-16 w-16 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                {form.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.logo_url}
                    alt="Business Logo"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <Building2 className="h-7 w-7 text-slate-400" />
                )}
              </div>
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                  {uploadingLogo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Upload Company Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </label>
                <p className="text-[11px] text-slate-400">
                  PNG, JPG, or WebP up to 2 MB.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Business Name *</Label>
                <Input
                  value={form.business_name}
                  onChange={(e) => handleChange("business_name", e.target.value)}
                  required
                />
              </div>
              <div>
                <Label>GSTIN</Label>
                <Input
                  value={form.gstin || ""}
                  onChange={(e) => handleChange("gstin", e.target.value.toUpperCase())}
                  placeholder="29AABCP1234D1Z5"
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={form.phone || ""}
                  onChange={(e) => handleChange("phone", e.target.value)}
                />
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email || ""}
                  onChange={(e) => handleChange("email", e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Address</Label>
                <Input
                  value={form.address || ""}
                  onChange={(e) => handleChange("address", e.target.value)}
                />
              </div>
              <div>
                <Label>City</Label>
                <Input
                  value={form.city || ""}
                  onChange={(e) => handleChange("city", e.target.value)}
                />
              </div>
              <div>
                <Label>State</Label>
                <Input
                  value={form.state || ""}
                  onChange={(e) => handleChange("state", e.target.value)}
                />
              </div>
              <div>
                <Label>State Code</Label>
                <Input
                  value={form.state_code || ""}
                  onChange={(e) => handleChange("state_code", e.target.value)}
                  placeholder="29"
                />
              </div>
              <div>
                <Label>Pincode</Label>
                <Input
                  value={form.pincode || ""}
                  onChange={(e) => handleChange("pincode", e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bank & UPI Details</CardTitle>
            <CardDescription>
              Displayed on your PDF invoices for fast customer payments.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Bank Name</Label>
              <Input
                value={form.bank_name || ""}
                onChange={(e) => handleChange("bank_name", e.target.value)}
              />
            </div>
            <div>
              <Label>Account Holder Name</Label>
              <Input
                value={form.account_holder_name || ""}
                onChange={(e) => handleChange("account_holder_name", e.target.value)}
              />
            </div>
            <div>
              <Label>Account Number</Label>
              <Input
                value={form.account_number || ""}
                onChange={(e) => handleChange("account_number", e.target.value)}
              />
            </div>
            <div>
              <Label>IFSC Code</Label>
              <Input
                value={form.ifsc_code || ""}
                onChange={(e) => handleChange("ifsc_code", e.target.value.toUpperCase())}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>UPI ID</Label>
              <Input
                value={form.upi_id || ""}
                onChange={(e) => handleChange("upi_id", e.target.value)}
                placeholder="yourbusiness@hdfcbank"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice & GST Defaults</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <Label>Invoice Prefix</Label>
                <Input
                  value={form.invoice_prefix}
                  onChange={(e) => handleChange("invoice_prefix", e.target.value.toUpperCase())}
                />
              </div>
              <div>
                <Label>Next Number</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.next_invoice_number}
                  onChange={(e) =>
                    handleChange("next_invoice_number", Number(e.target.value) || 1)
                  }
                />
              </div>
              <div>
                <Label>Payment Terms (Days)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.default_payment_terms}
                  onChange={(e) =>
                    handleChange("default_payment_terms", Number(e.target.value) || 0)
                  }
                />
              </div>
              <div>
                <Label>Default GST Rate (%)</Label>
                <Select
                  value={String(form.default_gst_rate)}
                  onChange={(e) =>
                    handleChange("default_gst_rate", Number(e.target.value))
                  }
                >
                  <option value="0">0% (No GST)</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </Select>
              </div>
              <div>
                <Label>Default Tax Type</Label>
                <Select
                  value={form.default_tax_type}
                  onChange={(e) =>
                    handleChange("default_tax_type", e.target.value as TaxType)
                  }
                >
                  <option value="cgst_sgst">CGST + SGST (Intra-state)</option>
                  <option value="igst">IGST (Inter-state)</option>
                  <option value="none">No Tax</option>
                </Select>
              </div>
              <div>
                <Label>Default Template</Label>
                <Select
                  value={form.default_template}
                  onChange={(e) =>
                    handleChange("default_template", e.target.value as TemplateSlug)
                  }
                >
                  <option value="classic-blue">Classic Split</option>
                  <option value="modern-minimal">Modern Minimal</option>
                  <option value="executive-navy">Executive Banner</option>
                  <option value="compact-gst">Compact GST Pro</option>
                  <option value="creative-sidebar">Creative Accent</option>
                </Select>
              </div>
            </div>

            {/* Visual Format & Color Theme Picker */}
            <div className="pt-2 space-y-3 border-t border-slate-100">
              <div>
                <Label>Invoice Format Style</Label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {[
                    { id: "classic-blue", name: "Classic Split", desc: "Accent top border" },
                    { id: "modern-minimal", name: "Modern Minimal", desc: "Clean & airy" },
                    { id: "executive-navy", name: "Executive Banner", desc: "Bold header band" },
                    { id: "compact-gst", name: "Compact GST Pro", desc: "Boxed GST grid" },
                    { id: "creative-sidebar", name: "Creative Accent", desc: "Left color stripe" },
                  ].map((tpl) => {
                    const active = form.default_template === tpl.id;
                    const accent = form.default_accent_color || "#2563EB";
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleChange("default_template", tpl.id as TemplateSlug)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? "border-[#2563EB] bg-blue-50/50 ring-2 ring-[#2563EB]/20"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div
                          className="h-2 w-10 rounded-full mb-2"
                          style={{ backgroundColor: accent }}
                        />
                        <div className="text-xs font-semibold text-[#0F172A]">
                          {tpl.name}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {tpl.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label>Invoice Accent Color</Label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {[
                    { hex: "#2563EB", label: "Royal Blue" },
                    { hex: "#0F172A", label: "Dark Navy" },
                    { hex: "#059669", label: "Emerald" },
                    { hex: "#7C3AED", label: "Violet" },
                    { hex: "#E11D48", label: "Rose" },
                    { hex: "#D97706", label: "Amber" },
                  ].map((c) => {
                    const active = (form.default_accent_color || "#2563EB").toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.label}
                        onClick={() => handleChange("default_accent_color", c.hex)}
                        className={`h-9 w-9 rounded-xl border-2 transition-transform cursor-pointer flex items-center justify-center ${
                          active ? "scale-110 border-slate-900" : "border-white shadow-xs"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {active && <Check className="h-4 w-4 text-white" />}
                      </button>
                    );
                  })}
                  <label className="inline-flex items-center gap-2 px-3 h-9 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="color"
                      value={form.default_accent_color || "#2563EB"}
                      onChange={(e) => handleChange("default_accent_color", e.target.value)}
                      className="h-5 w-5 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                    Custom ({form.default_accent_color || "#2563EB"})
                  </label>
                </div>
              </div>
            </div>

            <div>
              <Label>Default Terms & Conditions</Label>
              <Textarea
                value={form.terms_and_conditions || ""}
                onChange={(e) => handleChange("terms_and_conditions", e.target.value)}
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {savedMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 flex items-center gap-2">
            <Check className="h-4 w-4" />
            {savedMsg}
          </div>
        )}

        <div className="sticky bottom-20 lg:bottom-4 z-20 flex justify-end">
          <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto shadow-lg">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Business Settings
          </Button>
        </div>
      </form>
    </div>
  );
}
