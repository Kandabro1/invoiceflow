import { AlertCircle } from "lucide-react";

interface FormErrorSummaryProps {
  title?: string;
  errors: readonly string[];
}

export function FormErrorSummary({
  title = "Veuillez corriger les erreurs suivantes :",
  errors,
}: FormErrorSummaryProps) {
  if (errors.length === 0) {
    return null;
  }

  return (
    <div
      role="alert"
      className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">{title}</p>
          {errors.length === 1 ? (
            <p>{errors[0]}</p>
          ) : (
            <ul className="list-disc space-y-0.5 pl-4">
              {errors.map((err, index) => (
                <li key={`${index}-${err}`}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
