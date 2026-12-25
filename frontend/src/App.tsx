import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/Skeleton";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { useAuth } from "@/features/auth/auth-context";
import { AppLayout } from "@/layouts/AppLayout";
import { ThemeProvider } from "@/lib/theme";
import { NotFoundPage } from "@/routes/NotFoundPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

const HomePage = lazy(() =>
  import("@/features/home/HomePage").then((m) => ({ default: m.HomePage })),
);
const DashboardPage = lazy(() =>
  import("@/features/dashboard/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);
const LoginPage = lazy(() =>
  import("@/features/auth/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("@/features/auth/RegisterPage").then((m) => ({
    default: m.RegisterPage,
  })),
);
const ProfilePage = lazy(() =>
  import("@/features/auth/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function PageFallback() {
  return (
    <div role="status" aria-live="polite" className="space-y-4 py-6">
      <span className="sr-only">Chargement de la page…</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">
        Module en cours de construction (prochaines étapes G2 / G3).
      </p>
    </section>
  );
}

function PublicLayout({ children }: { children: ReactNode }) {
  return <AppLayout isAuthenticated={false}>{children}</AppLayout>;
}

function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <AppLayout
      isAuthenticated
      userName={user?.companyName}
      onLogout={() => void logout()}
    >
      {children}
    </AppLayout>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <PublicLayout>
                        <HomePage />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/login"
                    element={
                      <PublicLayout>
                        <LoginPage />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/register"
                    element={
                      <PublicLayout>
                        <RegisterPage />
                      </PublicLayout>
                    }
                  />

                  <Route element={<ProtectedRoute />}>
                    <Route
                      path="/dashboard"
                      element={
                        <AuthenticatedLayout>
                          <DashboardPage />
                        </AuthenticatedLayout>
                      }
                    />
                    <Route
                      path="/invoices"
                      element={
                        <AuthenticatedLayout>
                          <PlaceholderPage title="Factures" />
                        </AuthenticatedLayout>
                      }
                    />
                    <Route
                      path="/proformas"
                      element={
                        <AuthenticatedLayout>
                          <PlaceholderPage title="Proformas" />
                        </AuthenticatedLayout>
                      }
                    />
                    <Route
                      path="/clients"
                      element={
                        <AuthenticatedLayout>
                          <PlaceholderPage title="Clients" />
                        </AuthenticatedLayout>
                      }
                    />
                    <Route
                      path="/payments"
                      element={
                        <AuthenticatedLayout>
                          <PlaceholderPage title="Paiements" />
                        </AuthenticatedLayout>
                      }
                    />
                    <Route
                      path="/profile"
                      element={
                        <AuthenticatedLayout>
                          <ProfilePage />
                        </AuthenticatedLayout>
                      }
                    />
                  </Route>

                  <Route
                    path="*"
                    element={
                      <PublicLayout>
                        <NotFoundPage />
                      </PublicLayout>
                    }
                  />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
