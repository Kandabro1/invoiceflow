import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Pencil, Plus } from "lucide-react";
import { ApiError } from "@/api/client";
import { useInvoicesQuery } from "@/api/invoices";
import type { Invoice, InvoiceStatus, PaymentStatus } from "@/api/types";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { MoneyText } from "@/components/MoneyText";
import { Pagination } from "@/components/Pagination";
import { Skeleton } from "@/components/Skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateFr } from "@/lib/date";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

const PAGE_LIMIT = 20;

function InvoiceBadges({ invoice }: { invoice: Invoice }) {
  if (invoice.status === "BROUILLON") {
    return <StatusBadge status="BROUILLON" />;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {invoice.payment ? (
        <StatusBadge status={invoice.payment.status} />
      ) : (
        <StatusBadge status="ENVOYEE" />
      )}
      {invoice.payment?.isOverdue && <StatusBadge status="EN_RETARD" />}
    </div>
  );
}

function getInvoiceTitle(invoice: Invoice): string {
  return invoice.number ?? `Brouillon #${invoice.id}`;
}

export function InvoicesListPage() {
  useDocumentTitle("Factures");

  const statusId = useId();
  const paymentStatusId = useId();
  const overdueId = useId();

  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "">("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | "">("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);

  const invoicesQuery = useInvoicesQuery({
    status: statusFilter || undefined,
    paymentStatus: paymentFilter || undefined,
    overdue: overdueOnly ? true : undefined,
    page,
    limit: PAGE_LIMIT,
  });

  const hasActiveFilters =
    statusFilter !== "" || paymentFilter !== "" || overdueOnly;

  const resetFilters = (): void => {
    setStatusFilter("");
    setPaymentFilter("");
    setOverdueOnly(false);
    setPage(1);
  };

  const columns: readonly DataTableColumn<Invoice>[] = [
    {
      key: "number",
      header: "Numéro",
      render: (invoice) => (
        <Link
          to={`/invoices/${invoice.id}`}
          className="font-semibold text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        >
          {getInvoiceTitle(invoice)}
        </Link>
      ),
    },
    {
      key: "client",
      header: "Client",
      render: (invoice) => invoice.client.name,
    },
    {
      key: "dates",
      header: "Émission / Échéance",
      render: (invoice) => (
        <div className="text-xs">
          <p className="text-foreground">{formatDateFr(invoice.issueDate)}</p>
          <p className="text-muted-foreground">
            Éch. {formatDateFr(invoice.dueDate)}
          </p>
        </div>
      ),
    },
    {
      key: "total",
      header: "Total TTC",
      align: "right",
      render: (invoice) => (
        <MoneyText
          amount={invoice.totalTtc}
          currency={invoice.currency}
          className="font-semibold"
        />
      ),
    },
    {
      key: "balance",
      header: "Solde dû",
      align: "right",
      render: (invoice) =>
        invoice.payment ? (
          <MoneyText
            amount={invoice.payment.balance}
            currency={invoice.currency}
          />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: "Statut",
      render: (invoice) => <InvoiceBadges invoice={invoice} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (invoice) => (
        <div className="flex justify-end gap-2">
          <Link
            to={`/invoices/${invoice.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Détail</span>
          </Link>
          {invoice.status === "BROUILLON" && (
            <Link
              to={`/invoices/${invoice.id}/edit`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-primary-strong/40 bg-card px-3 py-2 text-sm font-medium text-primary-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>Modifier</span>
            </Link>
          )}
        </div>
      ),
    },
  ];

  const items = invoicesQuery.data?.items ?? [];
  const total = invoicesQuery.data?.total ?? 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Factures</h1>
          <p className="text-sm text-muted-foreground">
            Suivez vos brouillons, factures envoyées, paiements et retards.
          </p>
        </div>
        <Link
          to="/invoices/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nouvelle facture</span>
        </Link>
      </div>

      {/* Filtres */}
      <div className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <div className="space-y-1.5">
          <label
            htmlFor={statusId}
            className="block text-sm font-medium text-foreground"
          >
            Statut document
          </label>
          <select
            id={statusId}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as InvoiceStatus | "");
              setPage(1);
            }}
            className="block min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <option value="">Tous les statuts</option>
            <option value="BROUILLON">Brouillon</option>
            <option value="ENVOYEE">Envoyée</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={paymentStatusId}
            className="block text-sm font-medium text-foreground"
          >
            Statut paiement
          </label>
          <select
            id={paymentStatusId}
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value as PaymentStatus | "");
              setPage(1);
            }}
            className="block min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <option value="">Tous</option>
            <option value="NON_PAYEE">Non payée</option>
            <option value="PARTIELLEMENT_PAYEE">Partiellement payée</option>
            <option value="PAYEE">Payée</option>
          </select>
        </div>

        <label
          htmlFor={overdueId}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-foreground"
        >
          <input
            id={overdueId}
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => {
              setOverdueOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-input accent-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          />
          <span>En retard uniquement</span>
        </label>

        {hasActiveFilters && (
          <div className="flex justify-start lg:justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </div>

      {/* Contenu */}
      {invoicesQuery.isPending ? (
        <div
          role="status"
          aria-live="polite"
          className="space-y-3 rounded-lg border border-border bg-card p-4"
        >
          <span className="sr-only">Chargement des factures…</span>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : invoicesQuery.isError ? (
        <ErrorState
          message={
            invoicesQuery.error instanceof ApiError
              ? invoicesQuery.error.message
              : "Impossible de charger la liste des factures."
          }
          onRetry={() => void invoicesQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={
            hasActiveFilters
              ? "Aucune facture ne correspond aux filtres"
              : "Aucune facture pour le moment"
          }
          description={
            hasActiveFilters
              ? "Modifiez ou réinitialisez les filtres pour afficher vos factures."
              : "Créez votre première facture brouillon pour démarrer."
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-primary-strong hover:bg-muted"
              >
                Réinitialiser les filtres
              </button>
            ) : (
              <Link
                to="/invoices/new"
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Nouvelle facture</span>
              </Link>
            )
          }
        />
      ) : (
        <>
          {/* Cartes mobiles avec toutes les données essentielles */}
          <ul className="space-y-3 md:hidden">
            {items.map((invoice) => (
              <li
                key={invoice.id}
                className="rounded-lg border border-border bg-card p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/invoices/${invoice.id}`}
                      className="text-base font-semibold text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
                    >
                      {getInvoiceTitle(invoice)}
                    </Link>
                    <p className="text-sm font-medium text-foreground">
                      {invoice.client.name}
                    </p>
                  </div>
                  <InvoiceBadges invoice={invoice} />
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Émission</dt>
                    <dd className="font-medium text-foreground">
                      {formatDateFr(invoice.issueDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Échéance</dt>
                    <dd className="font-medium text-foreground">
                      {formatDateFr(invoice.dueDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Total TTC</dt>
                    <dd className="font-semibold text-foreground">
                      <MoneyText
                        amount={invoice.totalTtc}
                        currency={invoice.currency}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Solde dû</dt>
                    <dd className="font-semibold text-foreground">
                      {invoice.payment ? (
                        <MoneyText
                          amount={invoice.payment.balance}
                          currency={invoice.currency}
                        />
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                  <Link
                    to={`/invoices/${invoice.id}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    <span>Détail</span>
                  </Link>
                  {invoice.status === "BROUILLON" && (
                    <Link
                      to={`/invoices/${invoice.id}/edit`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-primary-strong/40 bg-background px-3 py-2 text-sm font-medium text-primary-strong hover:bg-elevated"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      <span>Modifier</span>
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {/* Tableau desktop */}
          <div className="hidden md:block">
            <DataTable
              caption="Liste des factures"
              hideCaption
              columns={columns}
              data={items}
              getRowKey={(invoice) => invoice.id}
            />
          </div>

          <Pagination
            page={page}
            limit={PAGE_LIMIT}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}
    </section>
  );
}