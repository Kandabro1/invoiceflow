import {
  AlertTriangle,
  Clock,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/Skeleton";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

interface KpiPlaceholder {
  title: string;
  hint: string;
  icon: LucideIcon;
}

const KPI_ITEMS: readonly KpiPlaceholder[] = [
  {
    title: "Chiffre d'affaires du mois",
    hint: "Total HT facturé sur le mois en cours",
    icon: TrendingUp,
  },
  {
    title: "Encaissé ce mois",
    hint: "Paiements reçus sur la période",
    icon: Wallet,
  },
  {
    title: "Impayés totaux",
    hint: "Reste à encaisser sur les factures envoyées",
    icon: Clock,
  },
  {
    title: "Factures en retard",
    hint: "Montant total dont l'échéance est dépassée",
    icon: AlertTriangle,
  },
];

export function DashboardPage() {
  useDocumentTitle("Tableau de bord");

  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Tableau de bord
        </h1>
        <p className="text-sm text-muted-foreground">
          Vue d&apos;ensemble de votre activité en XAF (données connectées en
          G3).
        </p>
      </header>

      <section aria-labelledby="kpi-section-title" className="space-y-4">
        <h2 id="kpi-section-title" className="sr-only">
          Indicateurs financiers
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {KPI_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} accentTop>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-3">
                    <h3 className="text-sm font-medium text-muted-foreground">
                      {item.title}
                    </h3>
                    <Skeleton className="h-7 w-28" />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.hint}.
                    </p>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-elevated text-primary-strong">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="overdue-section-title">
        <Card>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <h2
                  id="overdue-section-title"
                  className="text-lg font-semibold text-foreground"
                >
                  Factures en retard (5 dernières)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Suivi des échéances dépassées nécessitant une relance.
                </p>
              </div>
            </div>

            <EmptyState
              title="Aucune donnée disponible pour le moment"
              description="La liste des 5 factures en retard s'affichera ici dès que le module tableau de bord sera raccordé à l'API (G3)."
            />
          </div>
        </Card>
      </section>
    </div>
  );
}
