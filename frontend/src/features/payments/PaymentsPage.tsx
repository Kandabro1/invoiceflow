import { useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { ApiError } from "@/api/client";
import { useClientsQuery } from "@/api/clients";
import { usePaymentsQuery } from "@/api/payments";
import type { Payment, PaymentMethod } from "@/api/types";
import { Button } from "@/components/Button";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LiveNotification } from "@/components/LiveNotification";
import { MoneyText } from "@/components/MoneyText";
import { Pagination } from "@/components/Pagination";
import { Skeleton } from "@/components/Skeleton";
import { formatDateFr } from "@/lib/date";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { PaymentFormDialog } from "./PaymentFormDialog";

const PAGE_LIMIT = 20;

const METHOD_LABELS: Record<PaymentMethod, string> = {
  VIREMENT: "Virement",
  ESPECES: "Espèces",
  MOBILE_MONEY: "Mobile Money",
  CHEQUE: "Chèque",
  AUTRE: "Autre",
};

export function PaymentsPage() {
  useDocumentTitle("Paiements");

  const clientFilterId = useId();
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const clientIdNum = selectedClientId ? Number(selectedClientId) : undefined;

  const paymentsQuery = usePaymentsQuery({
    clientId: clientIdNum,
    page,
    limit: PAGE_LIMIT,
  });

  const clientsQuery = useClientsQuery({
    archived: false,
    page: 1,
    limit: 100,
  });

  const clientNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of clientsQuery.data?.items ?? []) {
      map.set(c.id, c.name);
    }
    return map;
  }, [clientsQuery.data]);

  const getClientLabel = (clientId: number): string =>
    clientNames.get(clientId) ?? `Client #${clientId}`;

  const columns: readonly DataTableColumn<Payment>[] = [
    {
      key: "date",
      header: "Date",
      render: (payment) => formatDateFr(payment.paymentDate),
    },
    {
      key: "client",
      header: "Client",
      render: (payment) => (
        <span className="font-medium text-foreground">
          {getClientLabel(payment.clientId)}
        </span>
      ),
    },
    {
      key: "method",
      header: "Méthode",
      render: (payment) => METHOD_LABELS[payment.method] ?? payment.method,
    },
    {
      key: "allocations",
      header: "Factures réglées",
      render: (payment) => (
        <ul className="flex flex-wrap gap-1.5">
          {payment.allocations.map((alloc) => (
            <li key={alloc.invoiceId}>
              <Link
                to={`/invoices/${alloc.invoiceId}`}
                className="inline-flex items-center rounded bg-elevated px-2 py-0.5 text-xs font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                {alloc.invoiceNumber ?? `#${alloc.invoiceId}`} (
                <MoneyText amount={alloc.amount} />)
              </Link>
            </li>
          ))}
        </ul>
      ),
    },
    {
      key: "amount",
      header: "Montant",
      align: "right",
      render: (payment) => (
        <MoneyText amount={payment.amount} className="font-semibold" />
      ),
    },
  ];

  const items = paymentsQuery.data?.items ?? [];
  const total = paymentsQuery.data?.total ?? 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Paiements</h1>
          <p className="text-sm text-muted-foreground">
            Enregistrez les règlements reçus et répartissez-les sur vos
            factures envoyées.
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nouveau paiement</span>
        </Button>
      </div>

      <LiveNotification
        message={notification}
        onClose={() => setNotification(null)}
      />

      {/* Filtre client */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-sm space-y-1.5">
          <label
            htmlFor={clientFilterId}
            className="block text-sm font-medium text-foreground"
          >
            Filtrer par client
          </label>
          <select
            id={clientFilterId}
            value={selectedClientId}
            onChange={(e) => {
              setSelectedClientId(e.target.value);
              setPage(1);
            }}
            className="block min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <option value="">Tous les clients</option>
            {(clientsQuery.data?.items ?? []).map((client) => (
              <option key={client.id} value={String(client.id)}>
                {client.name}
              </option>
            ))}
          </select>
        </div>

        {selectedClientId !== "" && (
          <button
            type="button"
            onClick={() => {
              setSelectedClientId("");
              setPage(1);
            }}
            className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            Réinitialiser le filtre
          </button>
        )}
      </div>

      {/* États */}
      {paymentsQuery.isPending ? (
        <div
          role="status"
          aria-live="polite"
          className="space-y-3 rounded-lg border border-border bg-card p-4"
        >
          <span className="sr-only">Chargement des paiements…</span>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : paymentsQuery.isError ? (
        <ErrorState
          message={
            paymentsQuery.error instanceof ApiError
              ? paymentsQuery.error.message
              : "Impossible de charger la liste des paiements."
          }
          onRetry={() => void paymentsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={
            selectedClientId !== ""
              ? "Aucun paiement pour ce client"
              : "Aucun paiement enregistré"
          }
          description={
            selectedClientId !== ""
              ? "Ce client n'a pas encore de règlement enregistré."
              : "Enregistrez un premier paiement dès qu'une facture envoyée est réglée."
          }
          action={
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Nouveau paiement</span>
            </Button>
          }
        />
      ) : (
        <>
          {/* Cartes mobiles */}
          <ul className="space-y-3 md:hidden">
            {items.map((payment) => (
              <li
                key={payment.id}
                className="rounded-lg border border-border bg-card p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      {getClientLabel(payment.clientId)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateFr(payment.paymentDate)} •{" "}
                      {METHOD_LABELS[payment.method] ?? payment.method}
                    </p>
                  </div>
                  <MoneyText
                    amount={payment.amount}
                    className="font-bold text-primary-strong"
                  />
                </div>

                <ul className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                  {payment.allocations.map((alloc) => (
                    <li key={alloc.invoiceId}>
                      <Link
                        to={`/invoices/${alloc.invoiceId}`}
                        className="inline-flex items-center rounded bg-elevated px-2 py-1 text-xs font-medium text-primary-strong hover:underline"
                      >
                        {alloc.invoiceNumber ?? `#${alloc.invoiceId}`} :{" "}
                        <MoneyText amount={alloc.amount} className="ml-1" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>

          {/* Tableau desktop */}
          <div className="hidden md:block">
            <DataTable
              caption="Liste des paiements"
              hideCaption
              columns={columns}
              data={items}
              getRowKey={(payment) => payment.id}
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

      <PaymentFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={(msg) => setNotification(msg)}
      />
    </section>
  );
}