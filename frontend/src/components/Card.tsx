import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  elevated?: boolean;
  accentTop?: boolean;
  className?: string;
}

export function Card({
  children,
  elevated = false,
  accentTop = false,
  className = "",
}: CardProps) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-border ${
        elevated
          ? "bg-elevated text-elevated-foreground shadow-md"
          : "bg-card text-card-foreground shadow-sm"
      } ${className}`}
    >
      {accentTop && (
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-primary via-accent to-secondary"
        />
      )}
      <div className="p-5 sm:p-6">{children}</div>
    </div>
  );
}
