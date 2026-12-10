import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  Send,
  XCircle,
  type LucideIcon,
} from "lucide-react";

export type StatusValue =
  | "BROUILLON"
  | "ENVOYEE"
  | "ACCEPTEE"
  | "REFUSEE"
  | "NON_PAYEE"
  | "PARTIELLEMENT_PAYEE"
  | "PAYEE"
  | "EN_RETARD";

interface StatusConfig {
  label: string;
  icon: LucideIcon;
  classes: string;
}

const STATUS_MAP: Record<StatusValue, StatusConfig> = {
  BROUILLON: {
    label: "Brouillon",
    icon: FileEdit,
    classes: "border-border bg-muted text-foreground",
  },
  ENVOYEE: {
    label: "Envoyée",
    icon: Send,
    classes:
      "border-blue-300 bg-blue-100 text-blue-900 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-200",
  },
  ACCEPTEE: {
    label: "Acceptée",
    icon: CheckCircle2,
    classes:
      "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200",
  },
  REFUSEE: {
    label: "Refusée",
    icon: XCircle,
    classes:
      "border-red-300 bg-red-100 text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-200",
  },
  NON_PAYEE: {
    label: "Non payée",
    icon: Clock,
    classes:
      "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200",
  },
  PARTIELLEMENT_PAYEE: {
    label: "Partiellement payée",
    icon: Clock,
    classes:
      "border-blue-300 bg-blue-100 text-blue-900 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-200",
  },
  PAYEE: {
    label: "Payée",
    icon: CheckCircle2,
    classes:
      "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200",
  },
  EN_RETARD: {
    label: "En retard",
    icon: AlertTriangle,
    classes:
      "border-red-300 bg-red-100 text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-200",
  },
};

interface StatusBadgeProps {
  status: StatusValue;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_MAP[status];
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${config.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
