export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'partially_paid' | 'overdue';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type TaxType = 'cgst_sgst' | 'igst' | 'none';
export type InvoiceSource = 'manual' | 'ai_text' | 'ai_voice';
export type PaymentMethod = 'upi' | 'bank_transfer' | 'cash' | 'card' | 'cheque' | 'other';
export type TemplateSlug =
  | 'classic-blue'
  | 'modern-minimal'
  | 'executive-navy'
  | 'compact-gst'
  | 'creative-sidebar';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  user_id: string;
  business_name: string;
  logo_url: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  state_code: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  bank_name: string | null;
  account_number: string | null;
  ifsc_code: string | null;
  account_holder_name: string | null;
  upi_id: string | null;
  invoice_prefix: string;
  next_invoice_number: number;
  default_payment_terms: number;
  default_gst_rate: number;
  default_tax_type: TaxType;
  default_template: TemplateSlug;
  default_accent_color?: string | null;
  terms_and_conditions: string | null;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address: string | null;
  city: string | null;
  state: string | null;
  state_code: string | null;
  pincode: string | null;
  gstin: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  hsn_sac_code: string | null;
  unit_price: number;
  gst_rate: number;
  discount_percent: number;
  created_at: string;
  updated_at: string;
}

export interface BusinessSnapshot {
  business_name: string;
  logo_url?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  state_code?: string | null;
  pincode?: string | null;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  bank_name?: string | null;
  account_number?: string | null;
  ifsc_code?: string | null;
  account_holder_name?: string | null;
  upi_id?: string | null;
  accent_color?: string | null;
}

export interface CustomerSnapshot {
  name: string;
  email?: string | null;
  phone?: string | null;
  billing_address?: string | null;
  city?: string | null;
  state?: string | null;
  state_code?: string | null;
  pincode?: string | null;
  gstin?: string | null;
}

export interface InvoiceItemInput {
  id?: string;
  description: string;
  hsn_sac_code?: string | null;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  gst_rate: number;
}

export interface CalculatedInvoiceItem extends InvoiceItemInput {
  discount_amount: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  line_total: number;
  sort_order: number;
}

export interface InvoiceActivityEntry {
  action: string;
  timestamp: string;
  details?: string;
}

export interface Invoice {
  id: string;
  user_id: string;
  business_id: string | null;
  customer_id: string | null;
  invoice_number: string;
  status: InvoiceStatus;
  payment_status: PaymentStatus;
  invoice_date: string;
  due_date: string;
  place_of_supply: string | null;
  tax_type: TaxType;
  template_slug: TemplateSlug;
  subtotal: number;
  discount_amount: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  grand_total: number;
  amount_paid: number;
  amount_in_words: string;
  notes: string | null;
  terms_and_conditions: string | null;
  payment_instructions: string | null;
  share_token: string;
  pdf_url: string | null;
  business_snapshot: BusinessSnapshot;
  customer_snapshot: CustomerSnapshot;
  source: InvoiceSource;
  deleted_at?: string | null;
  activity_history?: InvoiceActivityEntry[];
  created_at: string;
  updated_at: string;
  items?: CalculatedInvoiceItem[];
  payments?: InvoicePayment[];
}

export interface InvoicePayment {
  id: string;
  invoice_id: string;
  user_id: string;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
}

export interface InvoiceTemplate {
  id: string;
  slug: TemplateSlug;
  name: string;
  description: string | null;
  preview_config: Record<string, string>;
  is_system: boolean;
}

export interface AIExtractedInvoice {
  customer: {
    name: string | null;
    email: string | null;
    phone: string | null;
    billing_address: string | null;
    gstin: string | null;
    place_of_supply: string | null;
  };
  items: Array<{
    description: string;
    hsn_sac_code?: string | null;
    quantity: number;
    unit_price: number;
    discount_percent?: number;
    gst_rate?: number | null;
  }>;
  tax_rate_mentioned: number | null;
  tax_type_mentioned: TaxType | null;
  notes: string | null;
  missing_fields: string[];
  confidence_notes: string | null;
}
