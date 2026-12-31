import type { Business, Customer, Invoice } from "@/types/database";
import { calculateInvoiceTotals } from "@/lib/invoice-math";

export const DEMO_BUSINESS: Business = {
  id: "demo-biz-1",
  user_id: "demo-user",
  business_name: "PixelCraft Digital Studio",
  logo_url: null,
  address: "402, TechPark One, Indiranagar 100 Feet Road",
  city: "Bengaluru",
  state: "Karnataka",
  state_code: "29",
  pincode: "560038",
  phone: "+91 98450 12345",
  email: "billing@pixelcraft.in",
  gstin: "29AABCP1234D1Z5",
  bank_name: "HDFC Bank",
  account_number: "50200048192011",
  ifsc_code: "HDFC0001234",
  account_holder_name: "PixelCraft Digital Studio",
  upi_id: "pixelcraft@hdfcbank",
  invoice_prefix: "INV",
  next_invoice_number: 105,
  default_payment_terms: 14,
  default_gst_rate: 18,
  default_tax_type: "cgst_sgst",
  default_template: "classic-blue",
  terms_and_conditions:
    "Payment is due within 14 days of invoice date. Please quote the invoice number in your bank/UPI transfer remarks.",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

export const DEMO_CUSTOMERS: Customer[] = [
  {
    id: "demo-cust-1",
    user_id: "demo-user",
    name: "Rahul Sharma",
    email: "rahul.sharma@example.com",
    phone: "+91 98201 44556",
    billing_address: "21, Linking Road, Bandra West",
    city: "Mumbai",
    state: "Maharashtra",
    state_code: "27",
    pincode: "400050",
    gstin: "27AABCS9876E1Z2",
    notes: "Retainer client for web & SEO",
    created_at: "2026-01-10T00:00:00Z",
    updated_at: "2026-01-10T00:00:00Z",
  },
  {
    id: "demo-cust-2",
    user_id: "demo-user",
    name: "Amit Enterprises",
    email: "accounts@amitenterprises.in",
    phone: "+91 99001 77889",
    billing_address: "88, MG Road, Sector 14",
    city: "Bengaluru",
    state: "Karnataka",
    state_code: "29",
    pincode: "560001",
    gstin: "29AADCA4567M1Z8",
    notes: "Local Karnataka GST client",
    created_at: "2026-02-05T00:00:00Z",
    updated_at: "2026-02-05T00:00:00Z",
  },
  {
    id: "demo-cust-3",
    user_id: "demo-user",
    name: "Neha Kapoor Designs",
    email: "neha@kapoordesigns.co",
    phone: "+91 98111 33445",
    billing_address: "14, Hauz Khas Village",
    city: "New Delhi",
    state: "Delhi",
    state_code: "07",
    pincode: "110016",
    gstin: null,
    notes: "Branding and UI projects",
    created_at: "2026-03-12T00:00:00Z",
    updated_at: "2026-03-12T00:00:00Z",
  },
];

function buildDemoInvoice(
  id: string,
  invoice_number: string,
  customer: Customer,
  invoice_date: string,
  due_date: string,
  status: Invoice["status"],
  amount_paid: number,
  tax_type: Invoice["tax_type"],
  itemsInput: Array<{
    description: string;
    hsn_sac_code?: string;
    quantity: number;
    unit_price: number;
    discount_percent: number;
    gst_rate: number;
  }>,
  source: Invoice["source"] = "manual"
): Invoice {
  const totals = calculateInvoiceTotals(itemsInput, tax_type, 0);
  const payment_status: Invoice["payment_status"] =
    amount_paid >= totals.grand_total
      ? "paid"
      : amount_paid > 0
      ? "partial"
      : "unpaid";

  return {
    id,
    user_id: "demo-user",
    business_id: DEMO_BUSINESS.id,
    customer_id: customer.id,
    invoice_number,
    status,
    payment_status,
    invoice_date,
    due_date,
    place_of_supply: customer.state || "Karnataka",
    tax_type,
    template_slug: "classic-blue",
    subtotal: totals.subtotal,
    discount_amount: totals.discount_amount,
    taxable_amount: totals.taxable_amount,
    cgst_amount: totals.cgst_amount,
    sgst_amount: totals.sgst_amount,
    igst_amount: totals.igst_amount,
    total_tax: totals.total_tax,
    grand_total: totals.grand_total,
    amount_paid,
    amount_in_words: totals.amount_in_words,
    notes: "Thank you for your business!",
    terms_and_conditions: DEMO_BUSINESS.terms_and_conditions,
    payment_instructions: "Pay via UPI or NEFT/IMPS to the bank details below.",
    share_token: `demo-token-${id}`,
    pdf_url: null,
    business_snapshot: {
      business_name: DEMO_BUSINESS.business_name,
      address: DEMO_BUSINESS.address,
      city: DEMO_BUSINESS.city,
      state: DEMO_BUSINESS.state,
      state_code: DEMO_BUSINESS.state_code,
      pincode: DEMO_BUSINESS.pincode,
      phone: DEMO_BUSINESS.phone,
      email: DEMO_BUSINESS.email,
      gstin: DEMO_BUSINESS.gstin,
      bank_name: DEMO_BUSINESS.bank_name,
      account_number: DEMO_BUSINESS.account_number,
      ifsc_code: DEMO_BUSINESS.ifsc_code,
      account_holder_name: DEMO_BUSINESS.account_holder_name,
      upi_id: DEMO_BUSINESS.upi_id,
    },
    customer_snapshot: {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      billing_address: customer.billing_address,
      city: customer.city,
      state: customer.state,
      state_code: customer.state_code,
      pincode: customer.pincode,
      gstin: customer.gstin,
    },
    source,
    created_at: `${invoice_date}T10:00:00Z`,
    updated_at: `${invoice_date}T10:00:00Z`,
    items: totals.items,
  };
}

export const DEMO_INVOICES: Invoice[] = [
  buildDemoInvoice(
    "demo-inv-101",
    "INV-0101",
    DEMO_CUSTOMERS[0],
    "2026-12-02",
    "2026-12-16",
    "paid",
    38940,
    "igst",
    [
      {
        description: "Website Development - Responsive Next.js Marketing Site",
        hsn_sac_code: "998314",
        quantity: 1,
        unit_price: 25000,
        discount_percent: 0,
        gst_rate: 18,
      },
      {
        description: "Technical SEO & Performance Optimization",
        hsn_sac_code: "998314",
        quantity: 1,
        unit_price: 5000,
        discount_percent: 0,
        gst_rate: 18,
      },
      {
        description: "Managed Cloud Hosting (Annual)",
        hsn_sac_code: "998315",
        quantity: 1,
        unit_price: 3000,
        discount_percent: 0,
        gst_rate: 18,
      },
    ],
    "ai_text"
  ),
  buildDemoInvoice(
    "demo-inv-102",
    "INV-0102",
    DEMO_CUSTOMERS[1],
    "2026-12-10",
    "2026-12-24",
    "overdue",
    0,
    "cgst_sgst",
    [
      {
        description: "E-commerce Storefront Development & Payment Gateway Integration",
        hsn_sac_code: "998314",
        quantity: 1,
        unit_price: 25000,
        discount_percent: 0,
        gst_rate: 18,
      },
      {
        description: "Monthly Website Maintenance & Security Monitoring",
        hsn_sac_code: "998316",
        quantity: 1,
        unit_price: 5000,
        discount_percent: 0,
        gst_rate: 18,
      },
    ],
    "ai_voice"
  ),
  buildDemoInvoice(
    "demo-inv-103",
    "INV-0103",
    DEMO_CUSTOMERS[2],
    "2026-12-22",
    "2027-01-05",
    "partially_paid",
    12000,
    "igst",
    [
      {
        description: "Brand Identity & Design System Package",
        hsn_sac_code: "998391",
        quantity: 1,
        unit_price: 20000,
        discount_percent: 0,
        gst_rate: 18,
      },
    ],
    "manual"
  ),
  buildDemoInvoice(
    "demo-inv-104",
    "INV-0104",
    DEMO_CUSTOMERS[0],
    "2026-12-28",
    "2027-01-11",
    "sent",
    0,
    "igst",
    [
      {
        description: "Landing Page Conversion Redesign",
        hsn_sac_code: "998314",
        quantity: 1,
        unit_price: 15000,
        discount_percent: 0,
        gst_rate: 18,
      },
    ],
    "manual"
  ),
];
