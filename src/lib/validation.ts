import { z } from "zod";

export const businessSchema = z.object({
  business_name: z.string().trim().min(1, "Business name is required").max(160),
  logo_url: z.string().url().optional().nullable().or(z.literal("")),
  address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  state_code: z.string().trim().max(10).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email("Invalid email").optional().nullable().or(z.literal("")),
  gstin: z.string().trim().max(20).optional().nullable(),
  bank_name: z.string().trim().max(120).optional().nullable(),
  account_number: z.string().trim().max(60).optional().nullable(),
  ifsc_code: z.string().trim().max(20).optional().nullable(),
  account_holder_name: z.string().trim().max(120).optional().nullable(),
  upi_id: z.string().trim().max(100).optional().nullable(),
  invoice_prefix: z.string().trim().min(1).max(20).default("INV"),
  next_invoice_number: z.coerce.number().int().min(1).default(1),
  default_payment_terms: z.coerce.number().int().min(0).max(365).default(14),
  default_gst_rate: z.coerce.number().min(0).max(100).default(18),
  default_tax_type: z.enum(["cgst_sgst", "igst", "none"]).default("cgst_sgst"),
  default_template: z
    .enum([
      "classic-blue",
      "modern-minimal",
      "executive-navy",
      "compact-gst",
      "creative-sidebar",
    ])
    .default("classic-blue"),
  default_accent_color: z.string().trim().max(20).optional().nullable(),
  terms_and_conditions: z.string().trim().max(2000).optional().nullable(),
});

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(160),
  email: z.string().trim().email("Invalid email").optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(30).optional().nullable(),
  billing_address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  state_code: z.string().trim().max(10).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),
  gstin: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, "Product/Service name is required").max(200),
  description: z.string().trim().max(500).optional().nullable(),
  hsn_sac_code: z.string().trim().max(20).optional().nullable(),
  unit_price: z.coerce.number().min(0, "Price cannot be negative").default(0),
  gst_rate: z.coerce.number().min(0).max(100).default(18),
  discount_percent: z.coerce.number().min(0).max(100).default(0),
});

export const invoiceItemSchema = z.object({
  description: z.string().trim().min(1, "Item description is required").max(500),
  hsn_sac_code: z.string().trim().max(20).optional().nullable(),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unit_price: z.coerce.number().min(0, "Unit price cannot be negative"),
  discount_percent: z.coerce.number().min(0).max(100).default(0),
  gst_rate: z.coerce.number().min(0).max(100).default(0),
});

export const createInvoiceSchema = z.object({
  customer_id: z.string().uuid().optional().nullable(),
  invoice_number: z.string().trim().min(1, "Invoice number is required").max(50),
  status: z.enum(["draft", "sent", "paid", "partially_paid", "overdue"]).default("sent"),
  invoice_date: z.string().min(1, "Invoice date is required"),
  due_date: z.string().min(1, "Due date is required"),
  place_of_supply: z.string().trim().max(100).optional().nullable(),
  tax_type: z.enum(["cgst_sgst", "igst", "none"]).default("cgst_sgst"),
  template_slug: z
    .enum([
      "classic-blue",
      "modern-minimal",
      "executive-navy",
      "compact-gst",
      "creative-sidebar",
    ])
    .default("classic-blue"),
  extra_discount: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(2000).optional().nullable(),
  terms_and_conditions: z.string().trim().max(2000).optional().nullable(),
  payment_instructions: z.string().trim().max(1000).optional().nullable(),
  source: z.enum(["manual", "ai_text", "ai_voice"]).default("manual"),
  business_snapshot: z.object({
    business_name: z.string().trim().min(1),
    logo_url: z.string().optional().nullable(),
    address: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    state: z.string().optional().nullable(),
    state_code: z.string().optional().nullable(),
    pincode: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    email: z.string().optional().nullable(),
    gstin: z.string().optional().nullable(),
    bank_name: z.string().optional().nullable(),
    account_number: z.string().optional().nullable(),
    ifsc_code: z.string().optional().nullable(),
    account_holder_name: z.string().optional().nullable(),
    upi_id: z.string().optional().nullable(),
    accent_color: z.string().optional().nullable(),
  }),
  customer_snapshot: z.object({
    name: z.string().trim().min(1, "Customer name is required"),
    email: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    billing_address: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    state: z.string().optional().nullable(),
    state_code: z.string().optional().nullable(),
    pincode: z.string().optional().nullable(),
    gstin: z.string().optional().nullable(),
  }),
  items: z.array(invoiceItemSchema).min(1, "At least one item is required"),
});

export const paymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  payment_date: z.string().min(1),
  payment_method: z
    .enum(["upi", "bank_transfer", "cash", "card", "cheque", "other"])
    .default("upi"),
  reference_number: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});
