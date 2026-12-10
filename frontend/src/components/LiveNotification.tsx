import { CheckCircle2, Info, X } from "lucide-react";

interface LiveNotificationProps {
  message: string | null;
  type?: "success" | "info";
  onClose?: () => void;
}

export function LiveNotification({
  message,
  type = "success",
  onClose,
}: LiveNotificationProps) {
  return (
    <div aria-live="polite" role="status" className="min-h-0">
      {message && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3 text-sm text-foreground shadow-sm">
          <div className="flex items-center gap-2">
            {type === "success" ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-primary-strong"
                aria-hidden="true"
              />
            ) : (
              <Info
                className="h-4 w-4 shrink-0 text-primary-strong"
                aria-hidden="true"
              />
            )}
            <span>{message}</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la notification"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
