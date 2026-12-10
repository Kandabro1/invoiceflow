import { formatMoneyString } from "@/lib/money";

interface MoneyTextProps {
  amount: string;
  currency?: string;
  className?: string;
}

export function MoneyText({
  amount,
  currency = "FCFA",
  className = "",
}: MoneyTextProps) {
  return (
    <span className={`tabular-nums ${className}`}>
      {formatMoneyString(amount, currency)}
    </span>
  );
}
