import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  FileText,
  Pencil,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { ApiError } from "@/api/client";
import {
  useAcceptProformaMutation,
  useConvertProformaMutation,
  useDeleteProformaMutation,
  useProformaQuery,
  useRefuseProformaMutation,
  useSendProformaMutation,
} from "@/api/proformas";
import type { Line } from "@/api/types";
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

type ConfirmAction = "send" | "refuse" | "convert" | "delete" | null;

export function ProformaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const proformaId = id ? Number(id) : 0;

  const proformaQuery = useProformaQuery(
    Number.isInteger(proformaId) && proformaId > 0 ? proformaId : undefined,
  );

  const sendMutation = useSendProformaMutation();
  const acceptMutation = useAcceptProformaMutation();
  const refuseMutation = useRefuseProformaMutation();
  const convertMutation = useConvertProformaMutation();
  const deleteMutation = useDeleteProformaMutation();

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [emailWarning, setEmailWarning] = useState(false);
  const [actionErrors, setActionErrors] = useState<string[]>([]);
  const [actionErrorTitle, setActionErrorTitle] = useState(
    "Action impossible :",
  );

  const proforma = proformaQuery.data;
  useDocumentTitle(proforma ? proforma.reference : "Détail proforma");

  const isMutating =
    sendMutation.isPending ||
    acceptMutation.isPending ||
    refuseMutation.isPending ||
    convertMutation.isPending ||
    deleteMutation.isPending;

  const handleApiError = (err: unknown, defaultMsg: string): void => {
    if (err instanceof ApiError) {
      if (err.code === "INVOICE_NOT_READY") {
        setActionErrorTitle(
          "La proforma est incomplète (éléments manquants) :",
        );
        const missing = err.details.map((d) => d.message);
        setActionErrors(missing.length > 0 ? missing : [err.message]);
      } else {
        setActionErrorTitle("Action impossible :");
        setActionErrors([err.message]);
      }
    } else {
      setActionErrorTitle("Action impossible :");
      setActionErrors([defaultMsg]);
    }
  };

  const handleAccept = async (): Promise<void> => {
    if (!proforma) {
      return;
    }
    setActionErrors([]);
    setSuccessMsg(null);
    try {
      await acceptMutation.mutateAsync(proforma.id);
      setSuccessMsg(`Proforma ${proforma.reference} acceptée.`);
    } catch (err: unknown) {
      handleApiError(err, "Impossible d'accepter la proforma.");
    }
  };

  const handleConfirmDialog = async (): Promise<void> => {
    if (!proforma || !confirmAction) {
      return;
    }
    setActionErrors([]);
    setSuccessMsg(null);
    setEmailWarning(false);

    try {
      if (confirmAction === "send") {
        const res = await sendMutation.mutateAsync(proforma.id);
        setConfirmAction(null);
        setSuccessMsg(`Proforma ${res.proforma.reference} envoyée.`);
        if (res.warning === "EMAIL_FAILED") {
          setEmailWarning(true);
        }
      } else if (confirmAction === "refuse") {
        await refuseMutation.mutateAsync(proforma.id);
        setConfirmAction(null);
        setSuccessMsg(`Proforma ${proforma.reference} refusée.`);
      } else if (confirmAction === "convert") {
        const invoice = await convertMutation.mutateAsync(proforma.id);
        setConfirmAction(null);
        void navigate(`/invoices/${invoice.id}`);
      } else if (confirmAction === "delete") {
        await deleteMutation.mutateAsync(proforma.id);
        setConfirmAction(null);
        void navigate("/proformas", { replace: true });
      }
    } catch (err: unknown) {
      setConfirmAction(null);
      handleApiError(err, "Une erreur inattendue est survenue.");
    }
  };

  if (proformaQuery.isPending) {
    return (
      <div role="status" aria-live="polite" className="space-y-4">
        <span className="sr-only">Chargement de la proforma…</span>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (proformaQuery.isError || !proforma) {
    return (
      <ErrorState
        message={
          proformaQuery.error instanceof ApiError
            ? proformaQuery.error.message
            : "Proforma introuvable."
        }
        onRetry={() => void proformaQuery.refetch()}
      />
    );
  }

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
        <MoneyText amount={line.unitPriceHt} currency={proforma.currency} />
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
        <MoneyText amount={line.totalHt} currency={proforma.currency} />
      ),
    },
    {
      key: "totalTtc",
      header: "Total TTC",
      align: "right",
      render: (line) => (
        <MoneyText
          amount={line.totalTtc}
          currency={proforma.currency}
          className="font-semibold"
        />
      ),
    },
  ];

  const dialogConfig = {
    send: {
      title: "Envoyer la proforma",
      description:
        "La proforma passera au statut Envoyée et sera transmise par email au client.",
      confirmLabel: "Envoyer",
      variant: "primary" as const,
    },
    refuse: {
      title: "Refuser la proforma",
      description:
        "La proforma sera marquée comme Refusée et ne pourra plus être convertie en facture.",
      confirmLabel: "Refuser",
      variant: "destructive" as const,
    },
    convert: {
      title: "Convertir en facture brouillon",
      description:
        "Une facture brouillon avec une échéance à 30 jours va être créée à partir de cette proforma (qui restera Acceptée).",
      confirmLabel: "Convertir en facture",
      variant: "primary" as const,
    },
    delete: {
      title: "Supprimer la proforma",
      description:
        "Ce brouillon de proforma sera définitivement supprimé. Cette action est irréversible.",
      confirmLabel: "Supprimer",
      variant: "destructive" as const,
    },
  };

  const activeDialog = confirmAction ? dialogConfig[confirmAction] : null;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            to="/proformas"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Retour aux proformas</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">
              {proforma.reference}
            </h1>
            <StatusBadge status={proforma.status} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {proforma.status === "BROUILLON" && (
            <>
              <Link
                to={`/proformas/${proforma.id}/edit`}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary-strong/40 bg-card px-4 py-2 text-sm font-medium text-primary-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Modifier</span>
              </Link>
              <Button
                disabled={isMutating}
                onClick={() => setConfirmAction("send")}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Envoyer</span>
              </Button>
              <Button
                variant="destructive"
                disabled={isMutating}
                onClick={() => setConfirmAction("delete")}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Supprimer</span>
              </Button>
            </>
          )}

          {proforma.status === "ENVOYEE" && (
            <>
              <Button
                disabled={isMutating}
                isLoading={acceptMutation.isPending}
                onClick={() => void handleAccept()}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Accepter</span>
              </Button>
              <Button
                variant="destructive"
                disabled={isMutating}
                onClick={() => setConfirmAction("refuse")}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Refuser</span>
              </Button>
            </>
          )}

          {proforma.status === "ACCEPTEE" && proforma.invoiceId === null && (
            <Button
              disabled={isMutating}
              onClick={() => setConfirmAction("convert")}
            >
              <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
              <span>Convertir en facture</span>
            </Button>
          )}

          {proforma.invoiceId !== null && (
            <Link
              to={`/invoices/${proforma.invoiceId}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary-strong bg-card px-4 py-2 text-sm font-medium text-primary-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Voir la facture liée (#{proforma.invoiceId})</span>
            </Link>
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
              Proforma envoyée, mais email non transmis (EMAIL_FAILED)
            </p>
            <p className="mt-1">
              Le statut a bien été mis à jour. Le service email étant
              indisponible, informez directement votre client.
            </p>
          </div>
        </div>
      )}

      <FormErrorSummary title={actionErrorTitle} errors={actionErrors} />

      {/* Client & Dates */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Client
          </h2>
          <p className="mt-2 text-base font-semibold text-foreground">
            {proforma.client.name}
          </p>
          <div className="mt-2 space-y-1 text-sm text-muted-foreground">
            {hasText(proforma.client.niu) && <p>NIU : {proforma.client.niu}</p>}
            {hasText(proforma.client.address) && (
              <p>{proforma.client.address}</p>
            )}
            {hasText(proforma.client.email) && <p>{proforma.client.email}</p>}
            {hasText(proforma.client.phone) && <p>{proforma.client.phone}</p>}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-card p-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Date d&apos;émission</dt>
            <dd className="mt-1 font-medium text-foreground">
              {formatDateFr(proforma.issueDate)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Valide jusqu&apos;au</dt>
            <dd className="mt-1 font-medium text-foreground">
              {formatDateFr(proforma.validUntil)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Devise</dt>
            <dd className="mt-1 font-medium text-foreground">
              {proforma.currency}
            </dd>
          </div>
          {proforma.invoiceId !== null && (
            <div>
              <dt className="text-muted-foreground">Facture créée</dt>
              <dd className="mt-1">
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
      </div>

      {/* Lignes */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">
          Détail des lignes
        </h2>

        {proforma.lines.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
            Aucune ligne sur cette proforma.
          </p>
        ) : (
          <>
            <ul className="space-y-3 md:hidden">
              {proforma.lines.map((line) => (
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
                          currency={proforma.currency}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>TVA ({line.appliedRate} %)</dt>
                      <dd className="font-medium text-foreground">
                        <MoneyText
                          amount={line.totalVat}
                          currency={proforma.currency}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>Total TTC</dt>
                      <dd className="font-semibold text-foreground">
                        <MoneyText
                          amount={line.totalTtc}
                          currency={proforma.currency}
                        />
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <div className="hidden md:block">
              <DataTable
                caption="Lignes de la proforma"
                hideCaption
                columns={lineColumns}
                data={proforma.lines}
                getRowKey={(line) => line.id}
              />
            </div>
          </>
        )}
      </div>

      {/* Notes & Totaux */}
      <div className="grid gap-4 md:grid-cols-2">
        {hasText(proforma.notes) && (
          <div className="rounded-lg border border-border bg-card p-4 text-sm">
            <h2 className="font-semibold text-foreground">Notes</h2>
            <p className="mt-2 whitespace-pre-line text-muted-foreground">
              {proforma.notes}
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
                  amount={proforma.totalHt}
                  currency={proforma.currency}
                />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Total TVA</dt>
              <dd className="font-medium text-foreground">
                <MoneyText
                  amount={proforma.totalVat}
                  currency={proforma.currency}
                />
              </dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base">
              <dt className="font-semibold text-foreground">Total TTC</dt>
              <dd className="font-bold text-primary-strong">
                <MoneyText
                  amount={proforma.totalTtc}
                  currency={proforma.currency}
                />
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {activeDialog && (
        <ConfirmDialog
          open={confirmAction !== null}
          title={activeDialog.title}
          description={activeDialog.description}
          confirmLabel={activeDialog.confirmLabel}
          variant={activeDialog.variant}
          isLoading={isMutating}
          onConfirm={() => void handleConfirmDialog()}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </section>
  );
}