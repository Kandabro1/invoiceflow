import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { InvoicePaymentsSection } from "./InvoicePaymentsSection";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Lock,
  Pencil,
  Send,
  Trash2,
} from "lucide-react";
import { ApiError } from "@/api/client";
import {
  downloadInvoicePdfApi,
  useDeleteInvoiceMutation,
  useInvoiceQuery,
  useSendInvoiceMutation,
} from "@/api/invoices";
import type { Client, Invoice, Line, PartySnapshot } from "@/api/types";
import { Button } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ErrorState } from "@/components/ErrorState";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { LiveNotification } from "@/components/LiveNotification";
import { MoneyText } from "@/components/MoneyText";
import { Skeleton } from "@/components/Skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateFr } from "@/lib/date";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

function hasText(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function PartyCard({
  title,
  party,
}: {
  title: string;
  party: Client | PartySnapshot;
}) {
  const legalForm = "legalForm" in party ? party.legalForm : null;
  const rccm = "rccm" in party ? party.rccm : null;
  const cityCountry = [party.city, party.country].filter(hasText).join(", ");

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <p className="mt-2 text-base font-semibold text-foreground">
        {party.name}
      </p>
      <div className="mt-2 space-y-1 text-sm text-muted-foreground">
        {(hasText(legalForm) || hasText(party.niu) || hasText(rccm)) && (
          <dl className="space-y-1">
            {hasText(legalForm) && (
              <div>
                <dt className="inline font-medium text-foreground">Forme : </dt>
                <dd className="inline">{legalForm}</dd>
              </div>
            )}
            {hasText(party.niu) && (
              <div>
                <dt className="inline font-medium text-foreground">NIU : </dt>
                <dd className="inline">{party.niu}</dd>
              </div>
            )}
            {hasText(rccm) && (
              <div>
                <dt className="inline font-medium text-foreground">RCCM : </dt>
                <dd className="inline">{rccm}</dd>
              </div>
            )}
          </dl>
        )}
        {hasText(party.address) && <p>{party.address}</p>}
        {cityCountry.length > 0 && <p>{cityCountry}</p>}
        {hasText(party.email) && <p>{party.email}</p>}
        {hasText(party.phone) && <p>{party.phone}</p>}
      </div>
    </div>
  );
}

function InvoiceStatusBadges({ invoice }: { invoice: Invoice }) {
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

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const invoiceId = id ? Number(id) : 0;

  const invoiceQuery = useInvoiceQuery(
    Number.isInteger(invoiceId) && invoiceId > 0 ? invoiceId : undefined,
  );
  const sendMutation = useSendInvoiceMutation();
  const deleteMutation = useDeleteInvoiceMutation();

  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [emailWarning, setEmailWarning] = useState(false);
  const [actionErrors, setActionErrors] = useState<string[]>([]);
  const [actionErrorTitle, setActionErrorTitle] = useState(
    "Impossible d'effectuer cette action :",
  );

  const invoice = invoiceQuery.data;
  useDocumentTitle(
    invoice
      ? (invoice.number ?? `Brouillon #${invoice.id}`)
      : "Détail facture",
  );

  const handleConfirmSend = async (): Promise<void> => {
    if (!invoice) {
      return;
    }
    setActionErrors([]);
    setSuccessMsg(null);
    setEmailWarning(false);

    try {
      const result = await sendMutation.mutateAsync(invoice.id);
      setSendDialogOpen(false);
      setSuccessMsg(
        `Facture ${result.invoice.number ?? ""} envoyée et verrouillée.`,
      );
      if (result.warning === "EMAIL_FAILED") {
        setEmailWarning(true);
      }
    } catch (err: unknown) {
      setSendDialogOpen(false);
      if (err instanceof ApiError) {
        if (err.code === "INVOICE_NOT_READY") {
          setActionErrorTitle(
            "La facture n'est pas prête pour l'envoi (éléments manquants) :",
          );
          const missing = err.details.map((d) => d.message);
          setActionErrors(missing.length > 0 ? missing : [err.message]);
        } else {
          setActionErrorTitle("Erreur lors de l'envoi :");
          setActionErrors([err.message]);
        }
      } else {
        setActionErrorTitle("Erreur lors de l'envoi :");
        setActionErrors(["Une erreur inattendue est survenue."]);
      }
    }
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!invoice) {
      return;
    }
    setActionErrors([]);
    try {
      await deleteMutation.mutateAsync(invoice.id);
      setDeleteDialogOpen(false);
      void navigate("/invoices", { replace: true });
    } catch (err: unknown) {
      setDeleteDialogOpen(false);
      setActionErrorTitle("Suppression impossible :");
      setActionErrors([
        err instanceof ApiError
          ? err.message
          : "Impossible de supprimer ce brouillon.",
      ]);
    }
  };

  const handleDownloadPdf = async (): Promise<void> => {
    if (!invoice) {
      return;
    }
    setActionErrors([]);
    setIsDownloadingPdf(true);
    try {
      const { blob, filename } = await downloadInvoicePdfApi(invoice.id);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err: unknown) {
      setActionErrorTitle("Téléchargement PDF indisponible :");
      setActionErrors([
        err instanceof ApiError
          ? err.message
          : "Le service PDF est temporairement indisponible.",
      ]);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  if (invoiceQuery.isPending) {
    return (
      <div role="status" aria-live="polite" className="space-y-4">
        <span className="sr-only">Chargement de la facture…</span>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (invoiceQuery.isError || !invoice) {
    return (
      <ErrorState
        message={
          invoiceQuery.error instanceof ApiError
            ? invoiceQuery.error.message
            : "Facture introuvable."
        }
        onRetry={() => void invoiceQuery.refetch()}
      />
    );
  }

  const isDraft = invoice.status === "BROUILLON";
  const lineColumns: readonly DataTableColumn<Line>[] = [
    {
      key: "description",
      header: "Description",
      render: (line) => line.description,
    },
    {
      key: "quantity",
      header: "Quantité",
      align: "right",
      render: (line) => <span className="tabular-nums">{line.quantity}</span>,
    },
    {
      key: "unitPriceHt",
      header: "PU HT",
      align: "right",
      render: (line) => (
        <MoneyText amount={line.unitPriceHt} currency={invoice.currency} />
      ),
    },
    {
      key: "vat",
      header: "TVA",
      align: "right",
      render: (line) => (
        <span className="tabular-nums">{line.appliedRate} %</span>
      ),
    },
    {
      key: "totalHt",
      header: "Total HT",
      align: "right",
      render: (line) => (
        <MoneyText amount={line.totalHt} currency={invoice.currency} />
      ),
    },
    {
      key: "totalTtc",
      header: "Total TTC",
      align: "right",
      render: (line) => (
        <MoneyText
          amount={line.totalTtc}
          currency={invoice.currency}
          className="font-semibold"
        />
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            to="/invoices"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Retour aux factures</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">
              {invoice.number ?? `Brouillon #${invoice.id}`}
            </h1>
            <InvoiceStatusBadges invoice={invoice} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isDraft ? (
            <>
              <Link
                to={`/invoices/${invoice.id}/edit`}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary-strong/40 bg-card px-4 py-2 text-sm font-medium text-primary-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Modifier</span>
              </Link>
              <Button
                onClick={() => setSendDialogOpen(true)}
                isLoading={sendMutation.isPending}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Envoyer la facture</span>
              </Button>
              <Button
                variant="destructive"
                onClick={() => setDeleteDialogOpen(true)}
                isLoading={deleteMutation.isPending}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Supprimer</span>
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => void handleDownloadPdf()}
              isLoading={isDownloadingPdf}
              loadingText="Téléchargement…"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Télécharger PDF</span>
            </Button>
          )}
        </div>
      </div>

      <LiveNotification
        message={successMsg}
        onClose={() => setSuccessMsg(null)}
      />

      {emailWarning && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              Facture verrouillée, mais email non envoyé (EMAIL_FAILED)
            </p>
            <p className="mt-1">
              Le numéro fiscal a bien été attribué. Le service d&apos;envoi
              d&apos;email étant indisponible, vous pouvez télécharger le PDF et
              le transmettre manuellement au client.
            </p>
          </div>
        </div>
      )}

      <FormErrorSummary title={actionErrorTitle} errors={actionErrors} />

      {!isDraft && (
        <div className="flex items-start gap-3 rounded-lg border border-border bg-elevated p-4 text-sm text-foreground">
          <Lock
            className="mt-0.5 h-5 w-5 shrink-0 text-primary-strong"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              Document verrouillé en lecture seule (RG7)
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Une facture envoyée ne peut plus être modifiée ni supprimée. Toute
              correction doit faire l&apos;objet d&apos;un nouveau document.
            </p>
          </div>
        </div>
      )}

      {/* Émetteur & Client */}
      <div className="grid gap-4 md:grid-cols-2">
        {invoice.issuer && (
          <PartyCard title="Émetteur" party={invoice.issuer} />
        )}
        <PartyCard title="Client" party={invoice.client} />
      </div>

      {/* Métadonnées */}
      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Date d&apos;émission</dt>
          <dd className="mt-1 font-medium text-foreground">
            {formatDateFr(invoice.issueDate)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Date d&apos;échéance</dt>
          <dd className="mt-1 font-medium text-foreground">
            {formatDateFr(invoice.dueDate)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Date d&apos;envoi</dt>
          <dd className="mt-1 font-medium text-foreground">
            {invoice.sentAt ? formatDateFr(invoice.sentAt) : "Non envoyée"}
          </dd>
        </div>
        {invoice.proformaId !== null && (
          <div>
            <dt className="text-muted-foreground">Proforma d&apos;origine</dt>
            <dd className="mt-1">
              <Link
                to={`/proformas/${invoice.proformaId}`}
                className="font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                Voir proforma #{invoice.proformaId}
              </Link>
            </dd>
          </div>
        )}
      </dl>

      {/* Lignes */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          Détail des lignes
        </h2>

        {invoice.lines.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
            Aucune ligne sur ce brouillon.
          </p>
        ) : (
          <>
            <ul className="space-y-3 md:hidden">
              {invoice.lines.map((line) => (
                <li
                  key={line.id}
                  className="rounded-lg border border-border bg-card p-4 text-sm"
                >
                  <p className="font-medium text-foreground">
                    {line.description}
                  </p>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <div>
                      <dt>Quantité</dt>
                      <dd className="font-medium text-foreground tabular-nums">
                        {line.quantity}
                      </dd>
                    </div>
                    <div>
                      <dt>PU HT</dt>
                      <dd className="font-medium text-foreground">
                        <MoneyText
                          amount={line.unitPriceHt}
                          currency={invoice.currency}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>TVA ({line.appliedRate} %)</dt>
                      <dd className="font-medium text-foreground">
                        <MoneyText
                          amount={line.totalVat}
                          currency={invoice.currency}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>Total TTC</dt>
                      <dd className="font-semibold text-foreground">
                        <MoneyText
                          amount={line.totalTtc}
                          currency={invoice.currency}
                        />
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <div className="hidden md:block">
              <DataTable
                caption="Lignes de la facture"
                hideCaption
                columns={lineColumns}
                data={invoice.lines}
                getRowKey={(line) => line.id}
              />
            </div>
          </>
        )}
      </div>

      {/* Totaux & Paiement */}
      <div className="grid gap-4 md:grid-cols-2">
        {hasText(invoice.notes) && (
          <div className="rounded-lg border border-border bg-card p-4 text-sm">
            <h2 className="font-semibold text-foreground">Notes</h2>
            <p className="mt-2 whitespace-pre-line text-muted-foreground">
              {invoice.notes}
            </p>
          </div>
        )}

        <div className="rounded-lg border border-border bg-elevated p-4 md:col-start-2">
          <h2 className="text-sm font-semibold text-foreground">Récapitulatif</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Total HT</dt>
              <dd className="font-medium text-foreground">
                <MoneyText
                  amount={invoice.totalHt}
                  currency={invoice.currency}
                />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Total TVA</dt>
              <dd className="font-medium text-foreground">
                <MoneyText
                  amount={invoice.totalVat}
                  currency={invoice.currency}
                />
              </dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base">
              <dt className="font-semibold text-foreground">Total TTC</dt>
              <dd className="font-bold text-primary-strong">
                <MoneyText
                  amount={invoice.totalTtc}
                  currency={invoice.currency}
                />
              </dd>
            </div>
            {invoice.payment && (
              <>
                <div className="flex justify-between pt-2">
                  <dt className="text-muted-foreground">Montant payé</dt>
                  <dd className="font-medium text-foreground">
                    <MoneyText
                      amount={invoice.payment.paidAmount}
                      currency={invoice.currency}
                    />
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="font-semibold text-foreground">Solde dû</dt>
                  <dd className="font-bold text-foreground">
                    <MoneyText
                      amount={invoice.payment.balance}
                      currency={invoice.currency}
                    />
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>
      </div>
    <InvoicePaymentsSection invoice={invoice} />
      <ConfirmDialog
        open={sendDialogOpen}
        title="Envoyer et verrouiller la facture"
        description="Un numéro fiscal définitif (FAC-AAAA-MM-NNN) va être attribué. La facture sera verrouillée sans modification possible et envoyée par email au client."
        confirmLabel="Envoyer la facture"
        isLoading={sendMutation.isPending}
        onConfirm={() => void handleConfirmSend()}
        onCancel={() => setSendDialogOpen(false)}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Supprimer le brouillon"
        description="Ce brouillon de facture sera définitivement supprimé. Cette action est irréversible."
        confirmLabel="Supprimer"
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </section>
  );
}