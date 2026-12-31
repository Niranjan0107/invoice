import { formatCurrency } from "@/lib/utils";
import type { Invoice } from "@/types/database";

export function buildInvoiceEditSummary(
  existing: Partial<Invoice>,
  next: {
    status?: string;
    invoice_date?: string;
    due_date?: string;
    place_of_supply?: string | null;
    tax_type?: string;
    template_slug?: string;
    grand_total?: number;
    customer_name?: string;
    items_count?: number;
    existing_items_count?: number;
    notes?: string | null;
  }
): string {
  const changes: string[] = [];

  if (next.customer_name && existing.customer_snapshot?.name && next.customer_name !== existing.customer_snapshot.name) {
    changes.push(`Customer: ${existing.customer_snapshot.name} → ${next.customer_name}`);
  }
  if (next.status && existing.status && next.status !== existing.status) {
    changes.push(`Status: ${existing.status} → ${next.status}`);
  }
  if (next.invoice_date && existing.invoice_date && next.invoice_date !== existing.invoice_date) {
    changes.push(`Invoice Date: ${existing.invoice_date} → ${next.invoice_date}`);
  }
  if (next.due_date && existing.due_date && next.due_date !== existing.due_date) {
    changes.push(`Due Date: ${existing.due_date} → ${next.due_date}`);
  }
  if (next.tax_type && existing.tax_type && next.tax_type !== existing.tax_type) {
    changes.push(`Tax Type: ${existing.tax_type} → ${next.tax_type}`);
  }
  if (next.template_slug && existing.template_slug && next.template_slug !== existing.template_slug) {
    changes.push(`Layout: ${existing.template_slug} → ${next.template_slug}`);
  }
  if (
    typeof next.items_count === "number" &&
    typeof next.existing_items_count === "number" &&
    next.items_count !== next.existing_items_count
  ) {
    changes.push(`Items: ${next.existing_items_count} → ${next.items_count}`);
  }
  if (
    typeof next.grand_total === "number" &&
    typeof existing.grand_total === "number" &&
    Math.abs(next.grand_total - Number(existing.grand_total)) > 0.01
  ) {
    changes.push(
      `Total: ${formatCurrency(Number(existing.grand_total))} → ${formatCurrency(next.grand_total)}`
    );
  }
  if (next.notes !== undefined && next.notes !== existing.notes) {
    changes.push("Notes updated");
  }

  if (changes.length === 0) {
    return "Line items or invoice details updated";
  }
  return changes.join(" · ");
}
