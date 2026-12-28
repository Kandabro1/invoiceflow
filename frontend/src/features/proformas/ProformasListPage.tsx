import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, FileText, Pencil, Plus } from "lucide-react";
import { ApiError } from "@/api/client";
import { useProformasQuery } from "@/api/proformas";
import type { Proforma, ProformaStatus } from "@/api/types";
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

export function ProformasListPage() {
  useDocumentTitle("Proformas");

  const statusId = useId();
  const [statusFilter, setStatusFilter] = useState<ProformaStatus | "">("");
  const [page, setPage] = useState(1);

  const proformasQuery = useProformasQuery({
    status: statusFilter || undefined,
    page,
    limit: PAGE_LIMIT,
  });

  const columns: readonly DataTableColumn<Proforma>[] = [
    {
      key: "reference",
      header: "Référence",
      render: (proforma) => (
        <Link
          to={`/proformas/${proforma.id}`}
          className="font-semibold text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        >
          {proforma.reference}
        </Link>
      ),
    },
    {
      key: "client",
      header: "Client",
      render: (proforma) => proforma.client.name,
    },
    {
      key: "dates",
      header: "Émission / Validité",
      render: (proforma) => (
        <div className="text-xs">
          <p className="text-foreground">{formatDateFr(proforma.issueDate)}</p>
          <p className="text-muted-foreground">
            Val. {formatDateFr(proforma.validUntil)}
          </p>
        </div>
      ),
    },
    {
      key: "total",
      header: "Total TTC",
      align: "right",
      render: (proforma) => (
        <MoneyText
          amount={proforma.totalTtc}
          currency={proforma.currency}
          className="font-semibold"
        />
      ),
    },
    {
      key: "status",
      header: "Statut",
      render: (proforma) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={proforma.status} />
          {proforma.invoiceId !== null && (
            <Link
              to={`/invoices/${proforma.invoiceId}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Facture #{proforma.invoiceId}</span>
            </Link>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (proforma) => (
        <div className="flex justify-end gap-2">
          <Link
            to={`/proformas/${proforma.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Détail</span>
          </Link>
          {proforma.status === "BROUILLON" && (
            <Link
              to={`/proformas/${proforma.id}/edit`}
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

  const items = proformasQuery.data?.items ?? [];
  const total = proformasQuery.data?.total ?? 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Proformas</h1>
          <p className="text-sm text-muted-foreground">
            Préparez vos devis proformas et convertissez-les en factures après
            acceptation.
          </p>
        </div>
        <Link
          to="/proformas/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nouvelle proforma</span>
        </Link>
      </div>

      {/* Filtre */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-xs space-y-1.5">
          <label
            htmlFor={statusId}
            className="block text-sm font-medium text-foreground"
          >
            Statut
          </label>
          <select
            id={statusId}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ProformaStatus | "");
              setPage(1);
            }}
            className="block min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <option value="">Tous les statuts</option>
            <option value="BROUILLON">Brouillon</option>
            <option value="ENVOYEE">Envoyée</option>
            <option value="ACCEPTEE">Acceptée</option>
            <option value="REFUSEE">Refusée</option>
          </select>
        </div>

        {statusFilter !== "" && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter("");
              setPage(1);
            }}
            className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {proformasQuery.isPending ? (
        <div
          role="status"
          aria-live="polite"
          className="space-y-3 rounded-lg border border-border bg-card p-4"
        >
          <span className="sr-only">Chargement des proformas…</span>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : proformasQuery.isError ? (
        <ErrorState
          message={
            proformasQuery.error instanceof ApiError
              ? proformasQuery.error.message
              : "Impossible de charger la liste des proformas."
          }
          onRetry={() => void proformasQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={
            statusFilter !== ""
              ? "Aucune proforma pour ce statut"
              : "Aucune proforma enregistrée"
          }
          description={
            statusFilter !== ""
              ? "Changez le filtre pour afficher d'autres proformas."
              : "Créez une première proforma pour chiffrer une prestation."
          }
          action={
            statusFilter === "" ? (
              <Link
                to="/proformas/new"
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Nouvelle proforma</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {items.map((proforma) => (
              <li
                key={proforma.id}
                className="rounded-lg border border-border bg-card p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/proformas/${proforma.id}`}
                      className="text-base font-semibold text-primary-strong hover:underline"
                    >
                      {proforma.reference}
                    </Link>
                    <p className="text-sm font-medium text-foreground">
                      {proforma.client.name}
                    </p>
                  </div>
                  <StatusBadge status={proforma.status} />
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Émission</dt>
                    <dd className="font-medium text-foreground">
                      {formatDateFr(proforma.issueDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Validité</dt>
                    <dd className="font-medium text-foreground">
                      {formatDateFr(proforma.validUntil)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Total TTC</dt>
                    <dd className="font-semibold text-foreground">
                      <MoneyText
                        amount={proforma.totalTtc}
                        currency={proforma.currency}
                      />
                    </dd>
                  </div>
                  {proforma.invoiceId !== null && (
                    <div>
                      <dt className="text-muted-foreground">Facture liée</dt>
                      <dd>
                        <Link
                          to={`/invoices/${proforma.invoiceId}`}
                          className="font-medium text-primary-strong hover:underline"
                        >
                          Facture #{proforma.invoiceId}
                        </Link>
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                  <Link
                    to={`/proformas/${proforma.id}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    <span>Détail</span>
                  </Link>
                  {proforma.status === "BROUILLON" && (
                    <Link
                      to={`/proformas/${proforma.id}/edit`}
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

          <div className="hidden md:block">
            <DataTable
              caption="Liste des proformas"
              hideCaption
              columns={columns}
              data={items}
              getRowKey={(proforma) => proforma.id}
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