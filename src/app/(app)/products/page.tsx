"use client";

import React, { useMemo, useState } from "react";
import {
  Edit2,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useAppData } from "@/components/providers/AppDataProvider";
import { formatCurrency } from "@/lib/utils";
import type { Product } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const EMPTY_PRODUCT = {
  id: "",
  name: "",
  description: "",
  hsn_sac_code: "",
  unit_price: 0,
  gst_rate: 18,
  discount_percent: 0,
};

export default function ProductsPage() {
  const { products, saveProduct, deleteProduct } = useAppData();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.hsn_sac_code && p.hsn_sac_code.toLowerCase().includes(q))
    );
  }, [products, search]);

  const openNew = () => {
    setForm(EMPTY_PRODUCT);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setForm({
      id: p.id,
      name: p.name,
      description: p.description || "",
      hsn_sac_code: p.hsn_sac_code || "",
      unit_price: Number(p.unit_price) || 0,
      gst_rate: Number(p.gst_rate) ?? 18,
      discount_percent: Number(p.discount_percent) || 0,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveProduct({
        ...form,
        id: form.id || undefined,
      });
      setModalOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save product/service"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete "${p.name}" from your catalog?`)) {
      return;
    }
    await deleteProduct(p.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Products & Services
          </h1>
          <p className="text-sm text-slate-500">
            Save items with default price, HSN/SAC, and GST — type while creating an invoice to auto-fill.
          </p>
        </div>
        <Button onClick={openNew} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Add Product / Service
        </Button>
      </div>

      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, description, or HSN/SAC..."
          className="pl-10"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Package className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">
              {search
                ? "No products or services match your search."
                : "No saved products or services yet."}
            </p>
            <Button onClick={openNew} size="sm">
              Add First Item
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((p) => (
            <Card
              key={p.id}
              className="hover:border-slate-300 transition-colors"
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-[#0F172A] truncate">
                      {p.name}
                    </h3>
                    {p.hsn_sac_code && (
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        HSN/SAC: {p.hsn_sac_code}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEdit(p)}
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#2563EB] cursor-pointer"
                      title="Edit"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(p)}
                      className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {p.description && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {p.description}
                  </p>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-sm text-[#2563EB]">
                    {formatCurrency(Number(p.unit_price))}
                  </span>
                  <div className="flex items-center gap-3 text-slate-500">
                    <span>GST: {p.gst_rate}%</span>
                    {Number(p.discount_percent) > 0 && (
                      <span>Disc: {p.discount_percent}%</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0F172A]">
                {form.id ? "Edit Product / Service" : "Add Product / Service"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <Label>Name / Title *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Website Development"
                  required
                />
              </div>

              <div>
                <Label>Default Description (for Invoice)</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="e.g. Responsive Next.js Website Design & Development"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Unit Price (₹) *</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.unit_price}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        unit_price: Number(e.target.value) || 0,
                      })
                    }
                    required
                  />
                </div>
                <div>
                  <Label>HSN / SAC Code</Label>
                  <Input
                    value={form.hsn_sac_code}
                    onChange={(e) =>
                      setForm({ ...form, hsn_sac_code: e.target.value })
                    }
                    placeholder="998314"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Default GST Rate (%)</Label>
                  <Select
                    value={String(form.gst_rate)}
                    onChange={(e) =>
                      setForm({ ...form, gst_rate: Number(e.target.value) })
                    }
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </Select>
                </div>
                <div>
                  <Label>Default Discount (%)</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={form.discount_percent}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discount_percent: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Item
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
