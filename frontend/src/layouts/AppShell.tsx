import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Building2,
  CreditCard,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Menu,
  Moon,
  Sun,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Footer } from "@/components/Footer";
import { UserMenu } from "@/components/UserMenu";
import { useTheme } from "@/lib/theme-context";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const APP_NAV_ITEMS: readonly NavItem[] = [
  { to: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { to: "/invoices", label: "Factures", icon: FileText },
  { to: "/proformas", label: "Proformas", icon: FileSpreadsheet },
  { to: "/clients", label: "Clients", icon: Users },
  { to: "/payments", label: "Paiements", icon: CreditCard },
  { to: "/profile", label: "Profil", icon: Building2 },
];

interface AppShellProps {
  children: ReactNode;
  userName?: string;
  onLogout?: () => void;
}

function SidebarLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <ul className="space-y-1.5">
      {APP_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === "/dashboard"}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "border border-primary-strong/30 bg-elevated font-semibold text-primary-strong shadow-sm"
                    : "font-medium text-muted-foreground hover:bg-elevated hover:text-foreground"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}

export function AppShell({ children, userName, onLogout }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { resolvedTheme, toggleTheme } = useTheme();
  const openBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }

    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        openBtnRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  const closeDrawer = (): void => {
    setDrawerOpen(false);
    openBtnRef.current?.focus();
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar Desktop */}
      <aside
        aria-label="Menu latéral"
        className="hidden w-64 shrink-0 flex-col border-r border-border bg-card lg:flex"
      >
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link
            to="/dashboard"
            className="flex min-h-11 items-center gap-2.5 rounded-md font-semibold text-foreground"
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
        </div>

        <nav aria-label="Navigation principale" className="flex-1 p-4">
          <SidebarLinks />
        </nav>
      </aside>

      {/* Drawer Mobile */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 lg:hidden"
          onClick={closeDrawer}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu de navigation"
            className="flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-md"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Link
                to="/dashboard"
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-11 items-center gap-2 font-semibold text-foreground"
              >
                <img
                  src="/logo.webp"
                  alt="InvoiceFlow"
                  width={30}
                  height={30}
                  className="h-7.5 w-7.5 shrink-0 rounded-md object-contain"
                />
                <span className="text-base tracking-tight">InvoiceFlow</span>
              </Link>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closeDrawer}
                aria-label="Fermer le menu"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-foreground hover:bg-elevated"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav
              aria-label="Navigation mobile"
              className="flex-1 overflow-y-auto p-4"
            >
              <SidebarLinks onNavigate={() => setDrawerOpen(false)} />
            </nav>
          </div>
        </div>
      )}

      {/* Colonne principale */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={openBtnRef}
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
                aria-label="Ouvrir le menu"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-elevated lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <Breadcrumb />
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  resolvedTheme === "dark"
                    ? "Activer le thème clair"
                    : "Activer le thème sombre"
                }
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-elevated"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Moon className="h-5 w-5" aria-hidden="true" />
                )}
              </button>

              <UserMenu userName={userName} onLogout={onLogout} />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6"
        >
          {children}
        </main>

        <Footer variant="app" />
      </div>
    </div>
  );
}
