import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { listPaymentsApi, PAYMENTS_QUERY_KEYS } from "@/api/payments";
import type { Invoice, PaymentMethod } from "@/api/types";
import { MoneyText } from "@/components/MoneyText";
import { Skeleton } from "@/components/Skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateFr } from "@/lib/date";

const METHOD_LABELS: Record<PaymentMethod, string> = {
  VIREMENT: "Virement",
  ESPECES: "Espèces",
  MOBILE_MONEY: "Mobile Money",
  CHEQUE: "Chèque",
  AUTRE: "Autre",
};

interface InvoiceAllocationRow {
  paymentId: number;
  paymentDate: string;
  method: PaymentMethod;
  paymentTotal: string;
  allocatedAmount: string;
}

export function InvoicePaymentsSection({ invoice }: { invoice: Invoice }) {
  const isSent = invoice.status === "ENVOYEE";
  const clientId = "id" in invoice.client ? invoice.client.id : undefined;

  const queryParams = { clientId, page: 1, limit: 100 };
  const paymentsQuery = useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.list(queryParams),
    queryFn: ({ signal }) => listPaymentsApi(queryParams, signal),
    enabled: isSent,
  });

  const allocations = useMemo<InvoiceAllocationRow[]>(() => {
    const rows: InvoiceAllocationRow[] = [];
    for (const payment of paymentsQuery.data?.items ?? []) {
      for (const alloc of payment.allocations) {
        if (alloc.invoiceId === invoice.id) {
          rows.push({
            paymentId: payment.id,
            paymentDate: payment.paymentDate,
            method: payment.method,
            paymentTotal: payment.amount,
            allocatedAmount: alloc.amount,
          });
        }
      }
    }
    return rows;
  }, [paymentsQuery.data, invoice.id]);

  if (!isSent || !invoice.payment) {
    return null;
  }

  const hasBalance = Number(invoice.payment.balance) > 0;

  return (
    <section
      aria-labelledby="invoice-payments-heading"
      className="space-y-4 rounded-lg border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="invoice-payments-heading"
            className="text-lg font-semibold text-foreground"
          >
            Paiements et allocations
          </h2>
          <StatusBadge status={invoice.payment.status} />
        </div>

        {hasBalance && (
          <Link
            to="/payments"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary-strong/40 bg-background px-4 py-2 text-sm font-medium text-primary-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            <span>Enregistrer un paiement</span>
          </Link>
        )}
      </div>

      <dl className="grid gap-3 rounded-md bg-elevated p-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted-foreground">Total TTC</dt>
          <dd className="font-semibold text-foreground">
            <MoneyText amount={invoice.totalTtc} currency={invoice.currency} />
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Montant payé</dt>
          <dd className="font-semibold text-foreground">
            <MoneyText
              amount={invoice.payment.paidAmount}
              currency={invoice.currency}
            />
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Solde restant dû</dt>
          <dd className="font-bold text-primary-strong">
            <MoneyText
              amount={invoice.payment.balance}
              currency={invoice.currency}
            />
          </dd>
        </div>
      </dl>

      {paymentsQuery.isPending ? (
        <div role="status" aria-live="polite" className="space-y-2">
          <span className="sr-only">Chargement des paiements…</span>
          <Skeleton className="h-10 w-full" />
        </div>
      ) : paymentsQuery.isError ? (
        <p className="text-sm text-destructive">
          Impossible de charger le détail des allocations.
        </p>
      ) : allocations.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aucun paiement alloué à cette facture pour le moment.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Historique des paiements alloués à la facture
            </caption>
            <thead className="border-b border-border text-xs uppercase text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Date
                </th>
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Méthode
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">
                  Paiement global
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Alloué à cette facture
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {allocations.map((row) => (
                <tr key={row.paymentId}>
                  <td className="py-2.5 pr-4">
                    {formatDateFr(row.paymentDate)}
                  </td>
                  <td className="py-2.5 pr-4">
                    {METHOD_LABELS[row.method] ?? row.method}
                  </td>
                  <td className="py-2.5 pr-4 text-right">
                    <MoneyText
                      amount={row.paymentTotal}
                      currency={invoice.currency}
                    />
                  </td>
                  <td className="py-2.5 text-right font-semibold">
                    <MoneyText
                      amount={row.allocatedAmount}
                      currency={invoice.currency}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}