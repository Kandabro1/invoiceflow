import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/Skeleton";
import { useAuth } from "@/features/auth/auth-context";

export function ProtectedRoute() {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 px-4"
      >
        <span className="sr-only">Vérification de votre session…</span>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
