import { Skeleton } from "@/components/Skeleton";

export function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 py-2"
    >
      <span className="sr-only">Chargement de la page…</span>
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}