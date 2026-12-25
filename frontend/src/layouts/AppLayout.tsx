import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Menu, Moon, Sun, X } from "lucide-react";
import { Footer } from "@/components/Footer";
import { useTheme } from "@/lib/theme-context";
import { AppShell } from "./AppShell";

const PUBLIC_SECTION_LINKS = [
  { href: "/#avantages", label: "Avantages" },
  { href: "/#fonctionnement", label: "Fonctionnement" },
  { href: "/#faq", label: "FAQ" },
] as const;

interface AppLayoutProps {
  children: ReactNode;
  isAuthenticated?: boolean;
  userName?: string;
  onLogout?: () => void;
}

export function AppLayout({
  children,
  isAuthenticated = false,
  userName,
  onLogout,
}: AppLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { resolvedTheme, toggleTheme } = useTheme();
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  useEffect(() => {
    if (isAuthenticated) {
      return;
    }
    const onScroll = (): void => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
        >
          Aller au contenu principal
        </a>
        <AppShell userName={userName} onLogout={onLogout}>
          {children}
        </AppShell>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Aller au contenu principal
      </a>

      <header
        className={`sticky top-0 z-40 transition-colors duration-200 ${
          scrolled || menuOpen
            ? "border-b border-border bg-card/85 shadow-sm backdrop-blur-md"
            : "border-b border-transparent bg-background/70 backdrop-blur-sm"
        }`}
      >
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-accent to-secondary"
        />

        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2.5 rounded-md px-1 font-semibold text-foreground"
          >
            <img
              src="/logo.webp"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-md object-contain"
            />
            <span className="text-lg tracking-tight">InvoiceFlow</span>
          </Link>

          {isHomePage && (
            <nav
              aria-label="Sections de la page"
              className="hidden items-center gap-1 lg:flex"
            >
              {PUBLIC_SECTION_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}

          <div className="flex items-center gap-2">
            <nav
              aria-label="Accès compte"
              className="hidden items-center gap-2 sm:flex"
            >
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-elevated"
              >
                Se connecter
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
              >
                <span>Créer un compte</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </nav>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === "dark"
                  ? "Activer le thème clair"
                  : "Activer le thème sombre"
              }
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-elevated"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-menu"
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-elevated sm:hidden"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            id="public-mobile-menu"
            className="border-t border-border bg-card px-4 py-4 sm:hidden"
          >
            <nav aria-label="Menu mobile" className="flex flex-col gap-2">
              {isHomePage &&
                PUBLIC_SECTION_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-elevated"
                  >
                    {item.label}
                  </a>
                ))}
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-elevated"
              >
                Se connecter
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                <span>Créer un compte</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none"
      >
        {children}
      </main>

      <Footer variant="public" />
    </div>
  );
}
