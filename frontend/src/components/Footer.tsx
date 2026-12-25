import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

interface FooterProps {
  variant: "public" | "app";
}

const PUBLIC_LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/login", label: "Se connecter" },
  { to: "/register", label: "Créer un compte" },
] as const;

const APP_LINKS = [
  { to: "/dashboard", label: "Tableau de bord" },
  { to: "/invoices", label: "Factures" },
  { to: "/proformas", label: "Proformas" },
  { to: "/clients", label: "Clients" },
  { to: "/payments", label: "Paiements" },
  { to: "/profile", label: "Profil" },
] as const;

export function Footer({ variant }: FooterProps) {
  const year = new Date().getFullYear();

  if (variant === "app") {
    return (
      <footer className="border-t border-border bg-card text-card-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <img
              src="/logo.webp"
              alt=""
              width={24}
              height={24}
              className="h-6 w-6 shrink-0 object-contain"
            />
            <span className="text-sm font-semibold text-foreground">
              InvoiceFlow
            </span>
          </div>

          <nav
            aria-label="Navigation pied de page"
            className="flex flex-wrap items-center gap-x-5 gap-y-1"
          >
            {APP_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="inline-flex min-h-9 items-center text-xs font-medium text-muted-foreground transition-colors hover:text-primary-strong"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <p className="text-xs text-muted-foreground">
            &copy; {year} InvoiceFlow
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-border bg-card text-card-foreground">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
        <div className="grid gap-8 md:grid-cols-12">
          {/* Marque */}
          <div className="space-y-3 md:col-span-5">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-md font-semibold text-foreground"
            >
              <img
                src="/logo.webp"
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 object-contain"
              />
              <span className="text-lg tracking-tight">InvoiceFlow</span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Facturation conforme pour freelances et TPE : proformas, factures
              verrouillées à l&apos;envoi, paiements partiels et export PDF en
              XAF.
            </p>
          </div>

          {/* Navigation Produit */}
          <nav aria-label="Produit" className="space-y-3 md:col-span-3">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Produit
            </h2>
            <ul className="flex flex-col gap-1">
              {PUBLIC_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex min-h-9 items-center text-sm text-muted-foreground transition-colors hover:text-primary-strong"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Encart Démonstration */}
          <div className="md:col-span-4">
            <div className="rounded-xl border border-border bg-elevated p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-primary-strong"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-foreground">
                  Environnement de démonstration
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Projet de démonstration : n&apos;utilisez que des données
                fictives.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {year} InvoiceFlow. Tous droits réservés.</p>
          <p>Conformité NIU / RCCM &bull; Devise XAF</p>
        </div>
      </div>
    </footer>
  );
}
