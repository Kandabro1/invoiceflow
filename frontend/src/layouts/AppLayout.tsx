import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "@/lib/theme-context";

interface NavItem {
  to: string;
  label: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: "/", label: "Tableau de bord" },
  { to: "/invoices", label: "Factures" },
  { to: "/proformas", label: "Proformas" },
  { to: "/clients", label: "Clients" },
  { to: "/payments", label: "Paiements" },
  { to: "/profile", label: "Profil" },
];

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
  const { resolvedTheme, toggleTheme } = useTheme();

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

  const closeMenu = (): void => {
    setMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Aller au contenu principal
      </a>

      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2 rounded-md px-1 font-semibold text-foreground"
          >
            <img
              src="/logo.webp"
              alt="InvoiceFlow"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-md object-contain"
            />
            <span className="text-lg tracking-tight">InvoiceFlow</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === "dark"
                  ? "Activer le thème clair"
                  : "Activer le thème sombre"
              }
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-controls="main-navigation"
                aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted md:hidden"
              >
                {menuOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>

        {isAuthenticated && (
          <nav
            id="main-navigation"
            aria-label="Navigation principale"
            className={`${menuOpen ? "block" : "hidden"} border-t border-border bg-card md:block`}
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-2 md:flex-row md:items-center md:justify-between">
              <ul className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center">
                {NAV_ITEMS.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={closeMenu}
                      end={item.to === "/"}
                      className={({ isActive }) =>
                        `inline-flex min-h-11 w-full items-center rounded-md px-3 py-2 text-sm font-medium md:w-auto ${
                          isActive
                            ? "bg-muted text-primary-strong"
                            : "text-foreground hover:bg-muted"
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between gap-3 border-t border-border pt-2 md:border-t-0 md:pt-0">
                {userName && (
                  <span className="truncate text-xs text-muted-foreground">
                    {userName}
                  </span>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      onLogout();
                    }}
                    className="inline-flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium text-destructive hover:bg-muted"
                  >
                    Déconnexion
                  </button>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none"
      >
        {children}
      </main>

      <footer className="border-t border-border bg-card py-4 text-center text-xs text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4">
          InvoiceFlow — Facturation conforme pour freelances et TPE
        </div>
      </footer>
    </div>
  );
}
