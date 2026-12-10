export function formatMoneyString(amount: string, currency = "FCFA"): string {
  const trimmed = amount.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return "—";
  }

  const isNegative = trimmed.startsWith("-");
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;
  const [integerPart, decimalPart] = unsigned.split(".");

  const formattedInteger = integerPart.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    "\u00A0",
  );
  const hasNonZeroDecimals =
    decimalPart !== undefined && /[1-9]/.test(decimalPart);

  const sign = isNegative ? "-" : "";
  const formattedNumber = hasNonZeroDecimals
    ? `${sign}${formattedInteger},${decimalPart}`
    : `${sign}${formattedInteger}`;

  return `${formattedNumber} ${currency}`;
}
