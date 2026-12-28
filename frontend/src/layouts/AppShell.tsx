import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Building2,
  CreditCard,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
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

const SIDEBAR_STORAGE_KEY = "invoiceflow-sidebar-collapsed";

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
  } catch {
    // Stockage indisponible : ignorer silencieusement
  }
}

interface AppShellProps {
  children: ReactNode;
  userName?: string;
  onLogout?: () => void;
}

function SidebarLinks({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-1.5">
      {APP_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.to} className="relative">
            <NavLink
              to={item.to}
              end={item.to === "/dashboard"}
              onClick={onNavigate}
              className={({ isActive }) =>
                `group relative flex min-h-11 items-center rounded-xl text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong motion-safe:transition-colors ${
                  collapsed
                    ? "justify-center px-2 py-2.5"
                    : "gap-3 px-3.5 py-2.5"
                } ${
                  isActive
                    ? collapsed
                      ? "border-2 border-primary-strong bg-elevated font-semibold text-primary-strong shadow-sm"
                      : "border border-primary-strong/40 border-l-4 border-l-primary-strong bg-elevated font-semibold text-primary-strong shadow-sm"
                    : "font-medium text-muted-foreground hover:bg-elevated hover:text-foreground"
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className={collapsed ? "sr-only" : "truncate"}>
                {item.label}
              </span>

              {collapsed && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-md group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity"
                >
                  {item.label}
                </span>
              )}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}

export function AppShell({ children, userName, onLogout }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() =>
    readSidebarCollapsed(),
  );
  const sidebarNavId = useId();
  const { resolvedTheme, toggleTheme } = useTheme();
  const openBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const toggleCollapsed = (): void => {
    setCollapsed((prev) => {
      const next = !prev;
      writeSidebarCollapsed(next);
      return next;
    });
  };

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }

    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        openBtnRef.current?.focus();
        return;
      }

      if (event.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) {
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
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
      {/* Sidebar Desktop repliable */}
      <aside
        aria-label="Menu latéral"
        className={`hidden shrink-0 flex-col border-r border-border bg-card lg:flex motion-safe:transition-[width] motion-safe:duration-200 ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div
          className={`flex border-b border-border ${
            collapsed
              ? "flex-col items-center gap-2 px-2 py-3"
              : "h-20 items-center justify-between gap-2 px-4"
          }`}
        >
          <Link
            to="/dashboard"
            aria-label={collapsed ? "InvoiceFlow — Tableau de bord" : undefined}
            className="flex min-h-11 min-w-0 items-center gap-3 rounded-md font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <img
              src="/logo.webp"
              alt=""
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-md object-contain"
            />
            {!collapsed && (
              <span className="truncate text-lg tracking-tight">
                InvoiceFlow
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-controls={sidebarNavId}
            aria-label={
              collapsed
                ? "Déplier la barre latérale"
                : "Replier la barre latérale"
            }
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav
          id={sidebarNavId}
          aria-label="Navigation principale"
          className={`flex-1 ${collapsed ? "p-2.5" : "p-4"}`}
        >
          <SidebarLinks collapsed={collapsed} />
        </nav>
      </aside>

      {/* Drawer Mobile (superposé sans réduire la largeur du contenu) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 lg:hidden"
          onClick={closeDrawer}
        >
          <div
            ref={drawerRef}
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
                className="flex min-h-11 items-center gap-2.5 rounded-md font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                <img
                  src="/logo.webp"
                  alt=""
                  width={44}
                  height={44}
                  className="h-11 w-11 shrink-0 rounded-md object-contain"
                />
                <span className="text-base tracking-tight">InvoiceFlow</span>
              </Link>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closeDrawer}
                aria-label="Fermer le menu"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-foreground hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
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

      {/* Colonne principale (sans footer sur les pages connectées) */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                ref={openBtnRef}
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
                aria-label="Ouvrir le menu"
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong lg:hidden"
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
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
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
          className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 outline-none sm:px-6 sm:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}