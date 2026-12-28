import Decimal from "decimal.js";

export interface LinePreviewInput {
  quantity: string;
  unitPriceHt: string;
  ratePercent: string;
}

export interface LinePreviewTotals {
  totalHt: string;
  totalVat: string;
  totalTtc: string;
}

const ZERO = "0.00";

function parseNonNegativeDecimal(raw: string): Decimal | null {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }
  try {
    return new Decimal(trimmed);
  } catch {
    return null;
  }
}

export function calculateLinePreview(
  input: LinePreviewInput,
): LinePreviewTotals {
  const qty = parseNonNegativeDecimal(input.quantity);
  const price = parseNonNegativeDecimal(input.unitPriceHt);
  const rate = parseNonNegativeDecimal(input.ratePercent);

  if (!qty || !price || !rate) {
    return { totalHt: ZERO, totalVat: ZERO, totalTtc: ZERO };
  }

  const totalHt = qty
    .mul(price)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const totalVat = totalHt
    .mul(rate)
    .div(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const totalTtc = totalHt
    .plus(totalVat)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    totalHt: totalHt.toFixed(2),
    totalVat: totalVat.toFixed(2),
    totalTtc: totalTtc.toFixed(2),
  };
}

export function calculateDocumentPreview(
  lines: readonly LinePreviewInput[],
): LinePreviewTotals {
  let sumHt = new Decimal(0);
  let sumVat = new Decimal(0);
  let sumTtc = new Decimal(0);

  for (const line of lines) {
    const computed = calculateLinePreview(line);
    sumHt = sumHt.plus(computed.totalHt);
    sumVat = sumVat.plus(computed.totalVat);
    sumTtc = sumTtc.plus(computed.totalTtc);
  }

  return {
    totalHt: sumHt.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
    totalVat: sumVat.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
    totalTtc: sumTtc.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
  };
}