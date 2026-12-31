import type {
  CalculatedInvoiceItem,
  InvoiceItemInput,
  TaxType,
} from "@/types/database";
import { round2 } from "@/lib/utils";

export interface InvoiceTotals {
  items: CalculatedInvoiceItem[];
  subtotal: number;
  discount_amount: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  grand_total: number;
  amount_in_words: string;
}

/**
 * Deterministic invoice calculation engine.
 * All financial calculations are performed in application code, never by AI.
 */
export function calculateInvoiceTotals(
  rawItems: InvoiceItemInput[],
  taxType: TaxType,
  overallDiscountAmount = 0
): InvoiceTotals {
  let subtotal = 0;
  let itemDiscounts = 0;
  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  const calculatedItems: CalculatedInvoiceItem[] = rawItems.map(
    (item, index) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const price = Math.max(0, Number(item.unit_price) || 0);
      const discountPct = Math.min(100, Math.max(0, Number(item.discount_percent) || 0));
      const gstRate =
        taxType === "none" ? 0 : Math.min(100, Math.max(0, Number(item.gst_rate) || 0));

      const lineGross = round2(qty * price);
      const lineDiscount = round2((lineGross * discountPct) / 100);
      const lineTaxable = round2(lineGross - lineDiscount);

      let cgst = 0;
      let sgst = 0;
      let igst = 0;

      if (taxType === "cgst_sgst" && gstRate > 0) {
        const halfRate = gstRate / 2;
        cgst = round2((lineTaxable * halfRate) / 100);
        sgst = round2((lineTaxable * halfRate) / 100);
      } else if (taxType === "igst" && gstRate > 0) {
        igst = round2((lineTaxable * gstRate) / 100);
      }

      const lineTotal = round2(lineTaxable + cgst + sgst + igst);

      subtotal = round2(subtotal + lineGross);
      itemDiscounts = round2(itemDiscounts + lineDiscount);
      totalTaxable = round2(totalTaxable + lineTaxable);
      totalCgst = round2(totalCgst + cgst);
      totalSgst = round2(totalSgst + sgst);
      totalIgst = round2(totalIgst + igst);

      return {
        ...item,
        quantity: qty,
        unit_price: price,
        discount_percent: discountPct,
        gst_rate: gstRate,
        discount_amount: lineDiscount,
        taxable_amount: lineTaxable,
        cgst_amount: cgst,
        sgst_amount: sgst,
        igst_amount: igst,
        line_total: lineTotal,
        sort_order: index,
      };
    }
  );

  // Apply optional invoice-level extra discount proportionally if provided
  const safeExtraDiscount = Math.min(
    totalTaxable,
    Math.max(0, round2(Number(overallDiscountAmount) || 0))
  );

  if (safeExtraDiscount > 0 && totalTaxable > 0) {
    const ratio = (totalTaxable - safeExtraDiscount) / totalTaxable;
    totalTaxable = round2(totalTaxable - safeExtraDiscount);
    totalCgst = round2(totalCgst * ratio);
    totalSgst = round2(totalSgst * ratio);
    totalIgst = round2(totalIgst * ratio);
  }

  const totalDiscount = round2(itemDiscounts + safeExtraDiscount);
  const totalTax = round2(totalCgst + totalSgst + totalIgst);
  const grandTotal = round2(totalTaxable + totalTax);

  return {
    items: calculatedItems,
    subtotal,
    discount_amount: totalDiscount,
    taxable_amount: totalTaxable,
    cgst_amount: totalCgst,
    sgst_amount: totalSgst,
    igst_amount: totalIgst,
    total_tax: totalTax,
    grand_total: grandTotal,
    amount_in_words: convertAmountToWords(grandTotal),
  };
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";

  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  const remainder = num % 100;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (remainder > 0) parts.push(twoDigitsToWords(remainder));

  return parts.join(" ").trim();
}

export function convertAmountToWords(amount: number): string {
  const safe = Math.max(0, round2(amount));
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);

  const rupeeWords = `${integerToIndianWords(rupees)} Rupee${rupees === 1 ? "" : "s"}`;
  if (paise > 0) {
    return `${rupeeWords} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${rupeeWords} Only`;
}
