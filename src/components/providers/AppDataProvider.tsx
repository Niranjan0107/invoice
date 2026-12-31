"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  Business,
  Customer,
  Invoice,
  InvoicePayment,
  PaymentMethod,
  Product,
} from "@/types/database";
import {
  DEMO_BUSINESS,
  DEMO_CUSTOMERS,
  DEMO_INVOICES,
  DEMO_PRODUCTS,
} from "@/lib/demo-data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { calculateInvoiceTotals } from "@/lib/invoice-math";
import { buildInvoiceEditSummary } from "@/lib/invoice-history";

interface AppDataContextValue {
  isDemo: boolean;
  loading: boolean;
  userEmail: string | null;
  business: Business;
  customers: Customer[];
  products: Product[];
  invoices: Invoice[];
  deletedInvoices: Invoice[];
  refreshAll: () => Promise<void>;
  saveBusiness: (data: Partial<Business>) => Promise<Business>;
  saveCustomer: (data: Partial<Customer> & { id?: string }) => Promise<Customer>;
  deleteCustomer: (id: string) => Promise<void>;
  saveProduct: (data: Partial<Product> & { id?: string }) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  createInvoice: (payload: Record<string, unknown>) => Promise<Invoice>;
  updateInvoice: (id: string, payload: Record<string, unknown>) => Promise<Invoice>;
  deleteInvoice: (id: string, permanent?: boolean) => Promise<void>;
  restoreInvoice: (id: string) => Promise<void>;
  recordPayment: (
    invoiceId: string,
    payment: {
      amount: number;
      payment_date: string;
      payment_method: PaymentMethod;
      reference_number?: string;
      notes?: string;
    }
  ) => Promise<Invoice>;
  getNextInvoiceNumber: () => string;
  signOut: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

const LS_BIZ = "invoicely_demo_business_v1";
const LS_CUST = "invoicely_demo_customers_v1";
const LS_PROD = "invoicely_demo_products_v1";
const LS_INV = "invoicely_demo_invoices_v1";

function hasDemoCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith("invoicely_demo=1"));
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [business, setBusiness] = useState<Business>(DEMO_BUSINESS);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);

  const activeInvoices = React.useMemo(
    () => allInvoices.filter((inv) => !inv.deleted_at),
    [allInvoices]
  );

  const [mountTime, setMountTime] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setMountTime(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);

  const deletedInvoices = React.useMemo(() => {
    if (!mountTime) {
      return allInvoices.filter((inv) => Boolean(inv.deleted_at));
    }
    const cutoff = mountTime - 30 * 24 * 60 * 60 * 1000;
    return allInvoices.filter(
      (inv) => inv.deleted_at && new Date(inv.deleted_at).getTime() >= cutoff
    );
  }, [allInvoices, mountTime]);

  const loadDemoData = useCallback(() => {
    setIsDemo(true);
    setUserEmail("demo@invoicely.ai");
    try {
      const savedBiz = localStorage.getItem(LS_BIZ);
      const savedCust = localStorage.getItem(LS_CUST);
      const savedProd = localStorage.getItem(LS_PROD);
      const savedInv = localStorage.getItem(LS_INV);

      setBusiness(savedBiz ? JSON.parse(savedBiz) : DEMO_BUSINESS);
      setCustomers(savedCust ? JSON.parse(savedCust) : DEMO_CUSTOMERS);
      setProducts(savedProd ? JSON.parse(savedProd) : DEMO_PRODUCTS);
      const parsedInv: Invoice[] = savedInv ? JSON.parse(savedInv) : DEMO_INVOICES;
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const purgedInv = parsedInv.filter(
        (inv) => !inv.deleted_at || new Date(inv.deleted_at).getTime() >= cutoff
      );
      if (purgedInv.length !== parsedInv.length) {
        localStorage.setItem(LS_INV, JSON.stringify(purgedInv));
      }
      setAllInvoices(purgedInv);
    } catch {
      setBusiness(DEMO_BUSINESS);
      setCustomers(DEMO_CUSTOMERS);
      setProducts(DEMO_PRODUCTS);
      setAllInvoices(DEMO_INVOICES);
    }
    setLoading(false);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    if (!isSupabaseConfigured() || hasDemoCookie()) {
      loadDemoData();
      return;
    }

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        loadDemoData();
        return;
      }

      setIsDemo(false);
      setUserEmail(user.email || null);

      const [bizRes, custRes, prodRes, invRes] = await Promise.all([
        fetch("/api/business"),
        fetch("/api/customers"),
        fetch("/api/products"),
        fetch("/api/invoices"),
      ]);

      if (bizRes.ok) {
        const bizJson = await bizRes.json();
        if (bizJson.business) setBusiness(bizJson.business);
      }
      if (custRes.ok) {
        const custJson = await custRes.json();
        setCustomers(custJson.customers || []);
      }
      if (prodRes.ok) {
        const prodJson = await prodRes.json();
        setProducts(prodJson.products || []);
      }
      if (invRes.ok) {
        const invJson = await invRes.json();
        setAllInvoices(invJson.invoices || []);
      }
    } catch (err) {
      console.error("Failed to load app data:", err);
    } finally {
      setLoading(false);
    }
  }, [loadDemoData]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await refreshAll();
    };
    void init();
    return () => {
      active = false;
    };
  }, [refreshAll]);

  const getNextInvoiceNumber = useCallback(() => {
    const prefix = business.invoice_prefix || "INV";
    const num = String(business.next_invoice_number || 1).padStart(4, "0");
    return `${prefix}-${num}`;
  }, [business.invoice_prefix, business.next_invoice_number]);

  const saveBusiness = useCallback(
    async (data: Partial<Business>): Promise<Business> => {
      if (isDemo) {
        const updated = {
          ...business,
          ...data,
          updated_at: new Date().toISOString(),
        };
        setBusiness(updated);
        localStorage.setItem(LS_BIZ, JSON.stringify(updated));
        return updated;
      }

      const res = await fetch("/api/business", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save business settings");
      setBusiness(json.business);
      return json.business;
    },
    [isDemo, business]
  );

  const saveCustomer = useCallback(
    async (data: Partial<Customer> & { id?: string }): Promise<Customer> => {
      if (isDemo) {
        const now = new Date().toISOString();
        if (data.id) {
          let updatedCustomer!: Customer;
          const next = customers.map((c) => {
            if (c.id === data.id) {
              updatedCustomer = { ...c, ...data, updated_at: now };
              return updatedCustomer;
            }
            return c;
          });
          setCustomers(next);
          localStorage.setItem(LS_CUST, JSON.stringify(next));
          return updatedCustomer;
        } else {
          const created: Customer = {
            id: `demo-cust-${Date.now()}`,
            user_id: "demo-user",
            name: data.name || "Unnamed Customer",
            email: data.email || null,
            phone: data.phone || null,
            billing_address: data.billing_address || null,
            city: data.city || null,
            state: data.state || null,
            state_code: data.state_code || null,
            pincode: data.pincode || null,
            gstin: data.gstin || null,
            notes: data.notes || null,
            created_at: now,
            updated_at: now,
          };
          const next = [created, ...customers];
          setCustomers(next);
          localStorage.setItem(LS_CUST, JSON.stringify(next));
          return created;
        }
      }

      const method = data.id ? "PUT" : "POST";
      const url = data.id ? `/api/customers/${data.id}` : "/api/customers";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save customer");
      await refreshAll();
      return json.customer;
    },
    [isDemo, customers, refreshAll]
  );

  const deleteCustomer = useCallback(
    async (id: string) => {
      if (isDemo) {
        const next = customers.filter((c) => c.id !== id);
        setCustomers(next);
        localStorage.setItem(LS_CUST, JSON.stringify(next));
        return;
      }
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Failed to delete customer");
      }
      setCustomers((prev) => prev.filter((c) => c.id !== id));
    },
    [isDemo, customers]
  );

  const saveProduct = useCallback(
    async (data: Partial<Product> & { id?: string }): Promise<Product> => {
      if (isDemo) {
        const now = new Date().toISOString();
        if (data.id) {
          let updatedProduct!: Product;
          const next = products.map((p) => {
            if (p.id === data.id) {
              updatedProduct = { ...p, ...data, updated_at: now };
              return updatedProduct;
            }
            return p;
          });
          setProducts(next);
          localStorage.setItem(LS_PROD, JSON.stringify(next));
          return updatedProduct;
        } else {
          const created: Product = {
            id: `demo-prod-${Date.now()}`,
            user_id: "demo-user",
            name: data.name || "Unnamed Item",
            description: data.description || null,
            hsn_sac_code: data.hsn_sac_code || null,
            unit_price: Number(data.unit_price) || 0,
            gst_rate: Number(data.gst_rate) ?? 18,
            discount_percent: Number(data.discount_percent) || 0,
            created_at: now,
            updated_at: now,
          };
          const next = [created, ...products];
          setProducts(next);
          localStorage.setItem(LS_PROD, JSON.stringify(next));
          return created;
        }
      }

      const method = data.id ? "PUT" : "POST";
      const url = data.id ? `/api/products/${data.id}` : "/api/products";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save product/service");
      await refreshAll();
      return json.product;
    },
    [isDemo, products, refreshAll]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (isDemo) {
        const next = products.filter((p) => p.id !== id);
        setProducts(next);
        localStorage.setItem(LS_PROD, JSON.stringify(next));
        return;
      }
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Failed to delete product/service");
      }
      setProducts((prev) => prev.filter((p) => p.id !== id));
    },
    [isDemo, products]
  );

  const createInvoice = useCallback(
    async (payload: Record<string, unknown>): Promise<Invoice> => {
      if (isDemo) {
        const now = new Date().toISOString();
        const items = (payload.items as Array<{
          description: string;
          hsn_sac_code?: string;
          quantity: number;
          unit_price: number;
          discount_percent: number;
          gst_rate: number;
        }>) || [];
        const taxType = (payload.tax_type as Invoice["tax_type"]) || "cgst_sgst";
        const extraDiscount = Number(payload.extra_discount) || 0;
        const totals = calculateInvoiceTotals(items, taxType, extraDiscount);

        const invoiceNumber = String(payload.invoice_number || getNextInvoiceNumber());
        if (allInvoices.some((i) => !i.deleted_at && i.invoice_number === invoiceNumber)) {
          throw new Error(`Invoice number ${invoiceNumber} already exists.`);
        }

        const created: Invoice = {
          id: `demo-inv-${Date.now()}`,
          user_id: "demo-user",
          business_id: business.id,
          customer_id: (payload.customer_id as string) || null,
          invoice_number: invoiceNumber,
          status: (payload.status as Invoice["status"]) || "sent",
          payment_status: payload.status === "paid" ? "paid" : "unpaid",
          invoice_date: String(payload.invoice_date),
          due_date: String(payload.due_date),
          place_of_supply: (payload.place_of_supply as string) || null,
          tax_type: taxType,
          template_slug: (payload.template_slug as Invoice["template_slug"]) || "classic-blue",
          subtotal: totals.subtotal,
          discount_amount: totals.discount_amount,
          taxable_amount: totals.taxable_amount,
          cgst_amount: totals.cgst_amount,
          sgst_amount: totals.sgst_amount,
          igst_amount: totals.igst_amount,
          total_tax: totals.total_tax,
          grand_total: totals.grand_total,
          amount_paid: payload.status === "paid" ? totals.grand_total : 0,
          amount_in_words: totals.amount_in_words,
          notes: (payload.notes as string) || null,
          terms_and_conditions: (payload.terms_and_conditions as string) || null,
          payment_instructions: (payload.payment_instructions as string) || null,
          share_token: `demo-share-${Date.now()}`,
          pdf_url: null,
          business_snapshot: payload.business_snapshot as Invoice["business_snapshot"],
          customer_snapshot: payload.customer_snapshot as Invoice["customer_snapshot"],
          source: (payload.source as Invoice["source"]) || "manual",
          deleted_at: null,
          activity_history: [
            {
              action: "created",
              timestamp: now,
              details: "Invoice created",
            },
          ],
          created_at: now,
          updated_at: now,
          items: totals.items,
          payments: [],
        };

        const nextInvoices = [created, ...allInvoices];
        setAllInvoices(nextInvoices);
        localStorage.setItem(LS_INV, JSON.stringify(nextInvoices));

        const nextBiz = {
          ...business,
          next_invoice_number: (business.next_invoice_number || 1) + 1,
        };
        setBusiness(nextBiz);
        localStorage.setItem(LS_BIZ, JSON.stringify(nextBiz));

        return created;
      }

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create invoice");
      await refreshAll();
      return json.invoice;
    },
    [isDemo, business, allInvoices, getNextInvoiceNumber, refreshAll]
  );

  const updateInvoice = useCallback(
    async (id: string, payload: Record<string, unknown>): Promise<Invoice> => {
      if (isDemo) {
        const existing = allInvoices.find((i) => i.id === id);
        if (!existing) throw new Error("Invoice not found");

        const items = (payload.items as Invoice["items"]) || existing.items || [];
        const taxType = (payload.tax_type as Invoice["tax_type"]) || existing.tax_type;
        const extraDiscount = Number(payload.extra_discount) || 0;
        const totals = calculateInvoiceTotals(items, taxType, extraDiscount);
        const now = new Date().toISOString();

        const updated: Invoice = {
          ...existing,
          ...payload,
          subtotal: payload.items ? totals.subtotal : existing.subtotal,
          discount_amount: payload.items ? totals.discount_amount : existing.discount_amount,
          taxable_amount: payload.items ? totals.taxable_amount : existing.taxable_amount,
          cgst_amount: payload.items ? totals.cgst_amount : existing.cgst_amount,
          sgst_amount: payload.items ? totals.sgst_amount : existing.sgst_amount,
          igst_amount: payload.items ? totals.igst_amount : existing.igst_amount,
          total_tax: payload.items ? totals.total_tax : existing.total_tax,
          grand_total: payload.items ? totals.grand_total : existing.grand_total,
          amount_in_words: payload.items ? totals.amount_in_words : existing.amount_in_words,
          items: payload.items ? totals.items : existing.items,
          activity_history: [
            ...(existing.activity_history || []),
            {
              action: payload.deleted_at === null ? "restored" : "edited",
              timestamp: now,
              details:
                payload.deleted_at === null
                  ? "Restored from Deleted"
                  : buildInvoiceEditSummary(existing, {
                      status: payload.status as string | undefined,
                      invoice_date: payload.invoice_date as string | undefined,
                      due_date: payload.due_date as string | undefined,
                      tax_type: payload.tax_type as string | undefined,
                      template_slug: payload.template_slug as string | undefined,
                      grand_total: payload.items ? totals.grand_total : undefined,
                      customer_name: (payload.customer_snapshot as Invoice["customer_snapshot"] | undefined)?.name,
                      items_count: Array.isArray(payload.items) ? payload.items.length : undefined,
                      existing_items_count: existing.items?.length,
                      notes: payload.notes as string | undefined,
                    }),
            },
          ],
          updated_at: now,
        };

        const next = allInvoices.map((i) => (i.id === id ? updated : i));
        setAllInvoices(next);
        localStorage.setItem(LS_INV, JSON.stringify(next));
        return updated;
      }

      const res = await fetch(`/api/invoices/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update invoice");
      setAllInvoices((prev) =>
        prev.map((inv) => (inv.id === id ? json.invoice : inv))
      );
      return json.invoice;
    },
    [isDemo, allInvoices]
  );

  const deleteInvoice = useCallback(
    async (id: string, permanent = false) => {
      if (isDemo) {
        const now = new Date().toISOString();
        const next = permanent
          ? allInvoices.filter((i) => i.id !== id)
          : allInvoices.map((i) =>
              i.id === id
                ? {
                    ...i,
                    deleted_at: now,
                    activity_history: [
                      ...(i.activity_history || []),
                      {
                        action: "deleted",
                        timestamp: now,
                        details: "Moved to Deleted (auto-removes after 30 days)",
                      },
                    ],
                  }
                : i
            );
        setAllInvoices(next);
        localStorage.setItem(LS_INV, JSON.stringify(next));
        return;
      }
      const res = await fetch(
        `/api/invoices/${id}${permanent ? "?permanent=true" : ""}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to delete invoice");
      }
      if (permanent || json.permanent) {
        setAllInvoices((prev) => prev.filter((i) => i.id !== id));
      } else if (json.invoice) {
        setAllInvoices((prev) =>
          prev.map((i) => (i.id === id ? json.invoice : i))
        );
      }
    },
    [isDemo, allInvoices]
  );

  const restoreInvoice = useCallback(
    async (id: string) => {
      await updateInvoice(id, { deleted_at: null });
    },
    [updateInvoice]
  );

  const recordPayment = useCallback(
    async (
      invoiceId: string,
      payment: {
        amount: number;
        payment_date: string;
        payment_method: PaymentMethod;
        reference_number?: string;
        notes?: string;
      }
    ): Promise<Invoice> => {
      if (isDemo) {
        const existing = allInvoices.find((i) => i.id === invoiceId);
        if (!existing) throw new Error("Invoice not found");

        const newPayment: InvoicePayment = {
          id: `demo-pay-${Date.now()}`,
          invoice_id: invoiceId,
          user_id: "demo-user",
          amount: payment.amount,
          payment_date: payment.payment_date,
          payment_method: payment.payment_method,
          reference_number: payment.reference_number || null,
          notes: payment.notes || null,
          created_at: new Date().toISOString(),
        };

        const newPaid = Math.min(existing.grand_total, existing.amount_paid + payment.amount);
        const payment_status: Invoice["payment_status"] =
          newPaid >= existing.grand_total ? "paid" : newPaid > 0 ? "partial" : "unpaid";
        const status: Invoice["status"] =
          payment_status === "paid"
            ? "paid"
            : payment_status === "partial"
            ? "partially_paid"
            : existing.status;

        const updated: Invoice = {
          ...existing,
          amount_paid: newPaid,
          payment_status,
          status,
          payments: [...(existing.payments || []), newPayment],
          updated_at: new Date().toISOString(),
        };

        const next = allInvoices.map((i) => (i.id === invoiceId ? updated : i));
        setAllInvoices(next);
        localStorage.setItem(LS_INV, JSON.stringify(next));
        return updated;
      }

      const res = await fetch(`/api/invoices/${invoiceId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payment),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to record payment");
      await refreshAll();
      return json.invoice;
    },
    [isDemo, allInvoices, refreshAll]
  );

  const signOut = useCallback(async () => {
    document.cookie = "invoicely_demo=; path=/; max-age=0";
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    router.push("/login");
  }, [router]);

  return (
    <AppDataContext.Provider
      value={{
        isDemo,
        loading,
        userEmail,
        business,
        customers,
        products,
        invoices: activeInvoices,
        deletedInvoices,
        refreshAll,
        saveBusiness,
        saveCustomer,
        deleteCustomer,
        saveProduct,
        deleteProduct,
        createInvoice,
        updateInvoice,
        deleteInvoice,
        restoreInvoice,
        recordPayment,
        getNextInvoiceNumber,
        signOut,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData must be used inside AppDataProvider");
  }
  return ctx;
}
