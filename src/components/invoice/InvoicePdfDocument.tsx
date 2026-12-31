import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";
import type { Invoice } from "@/types/database";

function inr(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `Rs. ${safe.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDate(d: string): string {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: "#0F172A",
    padding: 32,
    backgroundColor: "#FFFFFF",
  },
  headerClassic: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 3,
    paddingBottom: 14,
    marginBottom: 18,
  },
  headerMinimal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#CBD5E1",
    paddingBottom: 14,
    marginBottom: 18,
  },
  headerExecutive: {
    flexDirection: "row",
    justifyContent: "space-between",
    color: "#FFFFFF",
    padding: 18,
    borderRadius: 6,
    marginBottom: 18,
  },
  headerCompactGst: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 2,
    borderBottomColor: "#1E293B",
    backgroundColor: "#F8FAFC",
    padding: 14,
    marginBottom: 16,
  },
  headerCreative: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 14,
    marginBottom: 18,
  },
  bizName: {
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    marginBottom: 3,
  },
  muted: {
    fontSize: 8.5,
    color: "#475569",
    lineHeight: 1.4,
  },
  mutedLight: {
    fontSize: 8.5,
    color: "#F1F5F9",
    lineHeight: 1.4,
  },
  invLabel: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  invNumber: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
    marginBottom: 4,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#64748B",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#CBD5E1",
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingVertical: 7,
    paddingHorizontal: 6,
    fontSize: 9,
  },
  colIdx: { width: "6%" },
  colDesc: { width: "42%" },
  colQty: { width: "10%", textAlign: "right" },
  colRate: { width: "15%", textAlign: "right" },
  colGst: { width: "10%", textAlign: "right" },
  colAmt: { width: "17%", textAlign: "right" },
  totalsWrapper: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  leftCol: {
    width: "54%",
    paddingRight: 16,
  },
  rightCol: {
    width: "42%",
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
    fontSize: 9,
  },
  grandLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#CBD5E1",
    fontFamily: "Helvetica-Bold",
    fontSize: 11.5,
  },
  bankBox: {
    marginTop: 10,
    padding: 8,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 4,
  },
  footer: {
    marginTop: 24,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  signatureBox: {
    width: 150,
    borderTopWidth: 1,
    borderTopColor: "#94A3B8",
    paddingTop: 4,
    textAlign: "center",
    marginTop: 24,
  },
});

export function InvoicePdfDocument({ invoice }: { invoice: Invoice }) {
  const biz = invoice.business_snapshot;
  const cust = invoice.customer_snapshot;
  const items = invoice.items || [];
  const tpl = invoice.template_slug || "classic-blue";
  const accent = biz.accent_color || "#2563EB";

  const isExec = tpl === "executive-navy";
  const isMinimal = tpl === "modern-minimal";
  const isCompactGst = tpl === "compact-gst";
  const isCreative = tpl === "creative-sidebar";

  const headerStyle = isExec
    ? [styles.headerExecutive, { backgroundColor: accent }]
    : isMinimal
    ? styles.headerMinimal
    : isCompactGst
    ? styles.headerCompactGst
    : isCreative
    ? styles.headerCreative
    : [styles.headerClassic, { borderBottomColor: accent }];

  return (
    <Document>
      <Page
        size="A4"
        style={[
          styles.page,
          isCreative ? { borderLeftWidth: 6, borderLeftColor: accent } : {},
        ]}
      >
        {/* Header */}
        <View style={headerStyle}>
          <View style={{ flexDirection: "row", maxWidth: "60%" }}>
            {biz.logo_url && biz.logo_url.startsWith("http") && (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image
                src={biz.logo_url}
                style={{ width: 42, height: 42, marginRight: 10, borderRadius: 4 }}
              />
            )}
            <View>
              <Text style={styles.bizName}>{biz.business_name}</Text>
              <Text style={isExec ? styles.mutedLight : styles.muted}>
                {[biz.address, biz.city, biz.state, biz.pincode]
                  .filter(Boolean)
                  .join(", ")}
              </Text>
              {biz.gstin && (
                <Text style={isExec ? styles.mutedLight : styles.muted}>
                  GSTIN: {biz.gstin}
                </Text>
              )}
              <Text style={isExec ? styles.mutedLight : styles.muted}>
                {[biz.phone, biz.email].filter(Boolean).join(" | ")}
              </Text>
            </View>
          </View>

          <View style={{ alignItems: "flex-end" }}>
            <Text
              style={[
                styles.invLabel,
                { color: isExec ? "#FFFFFF" : isMinimal ? "#64748B" : accent },
              ]}
            >
              Tax Invoice
            </Text>
            <Text style={styles.invNumber}>{invoice.invoice_number}</Text>
            <Text style={isExec ? styles.mutedLight : styles.muted}>
              Date: {fmtDate(invoice.invoice_date)}
            </Text>
            <Text style={isExec ? styles.mutedLight : styles.muted}>
              Due: {fmtDate(invoice.due_date)}
            </Text>
            {invoice.place_of_supply && (
              <Text style={isExec ? styles.mutedLight : styles.muted}>
                Supply: {invoice.place_of_supply}
              </Text>
            )}
          </View>
        </View>

        {/* Bill To */}
        <View
          style={[
            styles.rowBetween,
            isCompactGst
              ? {
                  borderWidth: 1,
                  borderColor: "#CBD5E1",
                  padding: 10,
                  borderRadius: 4,
                }
              : {},
          ]}
        >
          <View style={{ maxWidth: "60%" }}>
            <Text style={styles.sectionLabel}>Bill To</Text>
            <Text
              style={{
                fontFamily: "Helvetica-Bold",
                fontSize: 11,
                marginBottom: 2,
              }}
            >
              {cust.name}
            </Text>
            {(cust.billing_address || cust.city || cust.state) && (
              <Text style={styles.muted}>
                {[cust.billing_address, cust.city, cust.state, cust.pincode]
                  .filter(Boolean)
                  .join(", ")}
              </Text>
            )}
            {cust.gstin && (
              <Text style={styles.muted}>GSTIN: {cust.gstin}</Text>
            )}
            {(cust.phone || cust.email) && (
              <Text style={styles.muted}>
                {[cust.phone, cust.email].filter(Boolean).join(" | ")}
              </Text>
            )}
          </View>

          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.sectionLabel}>Amount Due</Text>
            <Text
              style={{
                fontSize: 14,
                fontFamily: "Helvetica-Bold",
                color: accent,
              }}
            >
              {inr(Math.max(0, invoice.grand_total - (invoice.amount_paid || 0)))}
            </Text>
          </View>
        </View>

        {/* Table */}
        <View>
          <View style={styles.tableHeader}>
            <Text style={styles.colIdx}>#</Text>
            <Text style={styles.colDesc}>Description</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colRate}>Rate</Text>
            <Text style={styles.colGst}>GST</Text>
            <Text style={styles.colAmt}>Amount</Text>
          </View>
          {items.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={styles.colIdx}>{idx + 1}</Text>
              <View style={styles.colDesc}>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>
                  {item.description}
                </Text>
                {item.hsn_sac_code && (
                  <Text
                    style={{ fontSize: 7.5, color: "#64748B", marginTop: 1 }}
                  >
                    HSN/SAC: {item.hsn_sac_code}
                  </Text>
                )}
              </View>
              <Text style={styles.colQty}>{item.quantity}</Text>
              <Text style={styles.colRate}>{inr(item.unit_price)}</Text>
              <Text style={styles.colGst}>
                {invoice.tax_type === "none" ? "0%" : `${item.gst_rate}%`}
              </Text>
              <Text style={[styles.colAmt, { fontFamily: "Helvetica-Bold" }]}>
                {inr(item.line_total)}
              </Text>
            </View>
          ))}
        </View>

        {/* Totals + Bank */}
        <View style={styles.totalsWrapper}>
          <View style={styles.leftCol}>
            <Text style={styles.sectionLabel}>Amount in Words</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 9 }}>
              {invoice.amount_in_words}
            </Text>

            {(biz.bank_name || biz.account_number || biz.upi_id) && (
              <View style={styles.bankBox}>
                <Text
                  style={{
                    fontFamily: "Helvetica-Bold",
                    fontSize: 8.5,
                    marginBottom: 3,
                  }}
                >
                  Bank & UPI Payment Details
                </Text>
                {biz.bank_name && (
                  <Text style={styles.muted}>Bank: {biz.bank_name}</Text>
                )}
                {biz.account_holder_name && (
                  <Text style={styles.muted}>
                    A/C Name: {biz.account_holder_name}
                  </Text>
                )}
                {biz.account_number && (
                  <Text style={styles.muted}>A/C No: {biz.account_number}</Text>
                )}
                {biz.ifsc_code && (
                  <Text style={styles.muted}>IFSC: {biz.ifsc_code}</Text>
                )}
                {biz.upi_id && (
                  <Text
                    style={{
                      fontSize: 8.5,
                      color: accent,
                      fontFamily: "Helvetica-Bold",
                    }}
                  >
                    UPI ID: {biz.upi_id}
                  </Text>
                )}
              </View>
            )}
          </View>

          <View style={styles.rightCol}>
            <View style={styles.totalLine}>
              <Text style={styles.muted}>Subtotal</Text>
              <Text>{inr(invoice.subtotal)}</Text>
            </View>
            {invoice.discount_amount > 0 && (
              <View style={styles.totalLine}>
                <Text style={styles.muted}>Discount</Text>
                <Text>-{inr(invoice.discount_amount)}</Text>
              </View>
            )}
            <View style={styles.totalLine}>
              <Text style={styles.muted}>Taxable Amount</Text>
              <Text>{inr(invoice.taxable_amount)}</Text>
            </View>
            {invoice.tax_type === "cgst_sgst" && (
              <>
                <View style={styles.totalLine}>
                  <Text style={styles.muted}>CGST</Text>
                  <Text>{inr(invoice.cgst_amount)}</Text>
                </View>
                <View style={styles.totalLine}>
                  <Text style={styles.muted}>SGST</Text>
                  <Text>{inr(invoice.sgst_amount)}</Text>
                </View>
              </>
            )}
            {invoice.tax_type === "igst" && (
              <View style={styles.totalLine}>
                <Text style={styles.muted}>IGST</Text>
                <Text>{inr(invoice.igst_amount)}</Text>
              </View>
            )}
            <View style={[styles.grandLine, { color: accent }]}>
              <Text>Grand Total</Text>
              <Text>{inr(invoice.grand_total)}</Text>
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={{ width: "62%" }}>
            {invoice.payment_instructions && (
              <Text style={[styles.muted, { marginBottom: 4 }]}>
                Payment Instructions: {invoice.payment_instructions}
              </Text>
            )}
            {invoice.notes && (
              <Text style={[styles.muted, { marginBottom: 4 }]}>
                Notes: {invoice.notes}
              </Text>
            )}
            {invoice.terms_and_conditions && (
              <Text style={styles.muted}>
                Terms: {invoice.terms_and_conditions}
              </Text>
            )}
          </View>

          <View style={{ alignItems: "flex-end" }}>
            <View style={styles.signatureBox}>
              <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 8.5 }}>
                {biz.business_name}
              </Text>
              <Text style={{ fontSize: 7.5, color: "#64748B" }}>
                Authorized Signatory
              </Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}
