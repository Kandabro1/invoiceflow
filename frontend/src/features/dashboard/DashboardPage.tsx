import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  FilePlus2,
  TrendingUp,
} from "lucide-react";
import { ApiError } from "@/api/client";
import { useDashboardQuery } from "@/api/dashboard";
import type { OverdueInvoiceSummary } from "@/api/types";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ErrorState } from "@/components/ErrorState";
import { MoneyText } from "@/components/MoneyText";
import { Skeleton } from "@/components/Skeleton";
import { formatDateFr } from "@/lib/date";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-6"
    >
      <span className="sr-only">Chargement du tableau de bord…</span>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-xl" />
        ))}
      </div>
      <div className="rounded-xl border border-border bg-card p-4">
        <Skeleton className="mb-4 h-6 w-56" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  useDocumentTitle("Tableau de bord");

  const dashboardQuery = useDashboardQuery();

  const overdueColumns: readonly DataTableColumn<OverdueInvoiceSummary>[] = [
    {
      key: "number",
      header: "Facture",
      render: (item) => (
        <Link
          to={`/invoices/${item.id}`}
          className="font-semibold text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        >
          {item.number}
        </Link>
      ),
    },
    {
      key: "client",
      header: "Client",
      render: (item) => item.clientName,
    },
    {
      key: "dueDate",
      header: "Échéance dépassée",
      render: (item) => (
        <span className="text-destructive font-medium">
          {formatDateFr(item.dueDate)}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Solde dû",
      align: "right",
      render: (item) => (
        <MoneyText amount={item.balance} className="font-semibold" />
      ),
    },
  ];

  const data = dashboardQuery.data;
  const isAllZero =
    data !== undefined &&
    data.revenueHtMonth === "0.00" &&
    data.collectedMonth === "0.00" &&
    data.outstandingTotal === "0.00" &&
    data.overdueTotal === "0.00" &&
    data.overdueCount === 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Tableau de bord
          </h1>
          <p className="text-sm text-muted-foreground">
            Vue synthétique de votre activité du mois et des relances
            prioritaires.
          </p>
        </div>

        <Link
          to="/invoices/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          <span>Nouvelle facture</span>
        </Link>
      </div>

      {dashboardQuery.isPending ? (
        <DashboardSkeleton />
      ) : dashboardQuery.isError ? (
        <ErrorState
          message={
            dashboardQuery.error instanceof ApiError
              ? dashboardQuery.error.message
              : "Impossible de charger le tableau de bord."
          }
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : data ? (
        <>
          {/* Cartes KPI */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <article className="flex min-h-28 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  CA HT du mois
                </h2>
                <TrendingUp
                  className="h-4 w-4 shrink-0 text-primary-strong"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2 text-xl font-bold text-foreground tabular-nums">
                <MoneyText amount={data.revenueHtMonth} />
              </p>
            </article>

            <article className="flex min-h-28 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Encaissé ce mois
                </h2>
                <Banknote
                  className="h-4 w-4 shrink-0 text-primary-strong"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2 text-xl font-bold text-foreground tabular-nums">
                <MoneyText amount={data.collectedMonth} />
              </p>
            </article>

            <article className="flex min-h-28 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Encours total
                </h2>
                <Clock
                  className="h-4 w-4 shrink-0 text-primary-strong"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2 text-xl font-bold text-foreground tabular-nums">
                <MoneyText amount={data.outstandingTotal} />
              </p>
            </article>

            <article className="flex min-h-28 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Montant en retard
                </h2>
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2 text-xl font-bold text-foreground tabular-nums">
                <MoneyText amount={data.overdueTotal} />
              </p>
            </article>

            <article className="flex min-h-28 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Factures en retard
                </h2>
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-xl font-bold text-foreground tabular-nums">
                  {data.overdueCount}
                </p>
                <Link
                  to="/invoices"
                  className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
                >
                  <span>Voir</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </div>

          {isAllZero && (
            <div className="rounded-xl border border-dashed border-border bg-elevated p-5 text-sm">
              <p className="font-semibold text-foreground">
                Bienvenue sur InvoiceFlow
              </p>
              <p className="mt-1 text-muted-foreground">
                Aucune facture envoyée ni paiement enregistré ce mois-ci.
                Commencez par créer un client ou une première facture.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Link
                  to="/clients"
                  className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 py-2 font-medium text-primary-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
                >
                  Gérer les clients
                </Link>
                <Link
                  to="/invoices/new"
                  className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
                >
                  Créer une facture
                </Link>
              </div>
            </div>
          )}

          {/* 5 factures en retard */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-foreground">
                Factures en retard (5 plus anciennes)
              </h2>
              <Link
                to="/payments"
                className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                <span>Enregistrer un paiement</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {data.overdueInvoices.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-6 text-sm">
                <CheckCircle2
                  className="h-5 w-5 shrink-0 text-primary-strong"
                  aria-hidden="true"
                />
                <p className="text-foreground">
                  Aucune facture en retard. Vos échéances sont à jour.
                </p>
              </div>
            ) : (
              <>
                <ul className="space-y-3 md:hidden">
                  {data.overdueInvoices.map((inv) => (
                    <li
                      key={inv.id}
                      className="rounded-lg border border-border bg-card p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/invoices/${inv.id}`}
                            className="font-semibold text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
                          >
                            {inv.number}
                          </Link>
                          <p className="text-sm text-foreground">
                            {inv.clientName}
                          </p>
                        </div>
                        <MoneyText
                          amount={inv.balance}
                          className="font-bold text-foreground"
                        />
                      </div>
                      <p className="mt-2 text-xs font-medium text-destructive">
                        Échéance : {formatDateFr(inv.dueDate)}
                      </p>
                    </li>
                  ))}
                </ul>

                <div className="hidden md:block">
                  <DataTable
                    caption="Factures en retard"
                    hideCaption
                    columns={overdueColumns}
                    data={data.overdueInvoices}
                    getRowKey={(item) => item.id}
                  />
                </div>
              </>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}