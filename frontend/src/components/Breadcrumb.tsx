import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight } from "lucide-react";

const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Tableau de bord",
  invoices: "Factures",
  proformas: "Proformas",
  clients: "Clients",
  payments: "Paiements",
  profile: "Profil entreprise",
  new: "Nouveau",
};

interface Crumb {
  to: string;
  label: string;
}

function buildCrumbs(pathname: string): Crumb[] {
  const segments = pathname.split("/").filter(Boolean);
  if (
    segments.length === 0 ||
    (segments.length === 1 && segments[0] === "dashboard")
  ) {
    return [{ to: "/dashboard", label: "Tableau de bord" }];
  }

  const crumbs: Crumb[] = [{ to: "/dashboard", label: "Tableau de bord" }];
  let currentPath = "";

  for (const segment of segments) {
    currentPath += `/${segment}`;
    if (segment === "dashboard") {
      continue;
    }
    const label =
      ROUTE_LABELS[segment] ??
      (/^\d+$/.test(segment) ? `Détail #${segment}` : segment);
    crumbs.push({ to: currentPath, label });
  }

  return crumbs;
}

export function Breadcrumb() {
  const { pathname } = useLocation();
  const crumbs = buildCrumbs(pathname);

  return (
    <nav aria-label="Fil d'Ariane" className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={crumb.to}>
              {index > 0 && (
                <li aria-hidden="true" className="text-muted-foreground">
                  <ChevronRight className="h-4 w-4" />
                </li>
              )}
              <li className="min-w-0">
                {isLast ? (
                  <span
                    aria-current="page"
                    className="truncate font-semibold text-foreground"
                  >
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    to={crumb.to}
                    className="inline-flex min-h-9 items-center rounded-md px-1.5 text-muted-foreground hover:text-primary-strong"
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
