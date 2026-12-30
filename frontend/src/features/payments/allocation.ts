import Decimal from "decimal.js";
import type { Invoice } from "@/api/types";

const AMOUNT_REGEX = /^\d{1,13}(\.\d{1,2})?$/;

export function parseDecimalSafe(raw: string): Decimal | null {
  const trimmed = raw.trim();
  if (!AMOUNT_REGEX.test(trimmed)) {
    return null;
  }
  try {
    return new Decimal(trimmed);
  } catch {
    return null;
  }
}

export function getUnpaidClientInvoices(
  invoices: readonly Invoice[],
): Invoice[] {
  return invoices
    .filter((inv) => {
      if (inv.status !== "ENVOYEE" || !inv.payment) {
        return false;
      }
      const balance = parseDecimalSafe(inv.payment.balance);
      return balance !== null && balance.gt(0);
    })
    .sort((a, b) => {
      const dateCmp = a.dueDate.localeCompare(b.dueDate);
      return dateCmp !== 0 ? dateCmp : a.id - b.id;
    });
}

export function computeAutoAllocations(
  invoices: readonly Invoice[],
  paymentAmountRaw: string,
): Record<number, string> {
  const totalAmount = parseDecimalSafe(paymentAmountRaw);
  if (!totalAmount || totalAmount.lte(0)) {
    return {};
  }

  let remaining = totalAmount;
  const result: Record<number, string> = {};

  for (const invoice of getUnpaidClientInvoices(invoices)) {
    if (remaining.lte(0)) {
      break;
    }
    const balance = parseDecimalSafe(invoice.payment?.balance ?? "0.00");
    if (!balance || balance.lte(0)) {
      continue;
    }
    const allocated = Decimal.min(remaining, balance).toDecimalPlaces(
      2,
      Decimal.ROUND_HALF_UP,
    );
    if (allocated.gt(0)) {
      result[invoice.id] = allocated.toFixed(2);
      remaining = remaining.minus(allocated);
    }
  }

  return result;
}

export function sumAllocations(
  invoices: readonly Invoice[],
  allocationsMap: Readonly<Record<number, string>>,
): Decimal {
  let sum = new Decimal(0);
  for (const invoice of invoices) {
    const raw = allocationsMap[invoice.id];
    if (!raw || raw.trim() === "") {
      continue;
    }
    const dec = parseDecimalSafe(raw);
    if (dec && dec.gt(0)) {
      sum = sum.plus(dec);
    }
  }
  return sum.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}