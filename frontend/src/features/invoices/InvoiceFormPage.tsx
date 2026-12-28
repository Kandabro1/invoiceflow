import { useId, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Lock } from "lucide-react";
import { ApiError } from "@/api/client";
import { useClientsQuery } from "@/api/clients";
import {
  useCreateInvoiceMutation,
  useInvoiceQuery,
  useUpdateInvoiceMutation,
} from "@/api/invoices";
import { useTaxRatesQuery } from "@/api/taxRates";
import type { Client, Invoice, LineInput, TaxRate } from "@/api/types";
import { Button } from "@/components/Button";
import {
  DocumentLinesEditor,
  type DocumentLineFormValue,
} from "@/components/DocumentLinesEditor";
import { ErrorState } from "@/components/ErrorState";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { FormField } from "@/components/FormField";
import { LiveNotification } from "@/components/LiveNotification";
import { Skeleton } from "@/components/Skeleton";
import { addDaysIso, todayDoualaIso } from "@/lib/date";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

const QUANTITY_REGEX = /^\d{1,9}(\.\d{1,3})?$/;
const PRICE_REGEX = /^\d{1,13}(\.\d{1,2})?$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const lineSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "La description est requise.")
    .max(1000, "1000 caractères maximum."),
  quantity: z
    .string()
    .trim()
    .regex(QUANTITY_REGEX, "Nombre positif à 3 décimales maximum.")
    .refine((val) => Number(val) > 0, "La quantité doit être supérieure à 0."),
  unitPriceHt: z
    .string()
    .trim()
    .regex(PRICE_REGEX, "Montant positif à 2 décimales maximum."),
  taxRateId: z.string().min(1, "Sélectionnez un taux de TVA."),
});

const invoiceSchema = z.object({
  clientId: z.string().min(1, "Sélectionnez un client."),
  issueDate: z
    .string()
    .regex(DATE_REGEX, "Format attendu : AAAA-MM-JJ."),
  dueDate: z
    .string()
    .regex(DATE_REGEX, "Format attendu : AAAA-MM-JJ."),
  notes: z.string().max(2000, "2000 caractères maximum."),
  lines: z.array(lineSchema).min(1, "Ajoutez au moins une ligne."),
});

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

function mapInvoiceToFormValues(
  invoice: Invoice | undefined,
  defaultTaxRateId: string,
): InvoiceFormValues {
  if (!invoice) {
    const today = todayDoualaIso();
    return {
      clientId: "",
      issueDate: today,
      dueDate: addDaysIso(today, 30),
      notes: "",
      lines: [
        {
          description: "",
          quantity: "1.000",
          unitPriceHt: "0.00",
          taxRateId: defaultTaxRateId,
        },
      ],
    };
  }

  const mappedLines: DocumentLineFormValue[] =
    invoice.lines.length > 0
      ? invoice.lines.map((line) => ({
          description: line.description,
          quantity: line.quantity,
          unitPriceHt: line.unitPriceHt,
          taxRateId: String(line.taxRateId),
        }))
      : [
          {
            description: "",
            quantity: "1.000",
            unitPriceHt: "0.00",
            taxRateId: defaultTaxRateId,
          },
        ];

  const clientIdValue =
    "id" in invoice.client ? String(invoice.client.id) : "";

  return {
    clientId: clientIdValue,
    issueDate: invoice.issueDate ?? todayDoualaIso(),
    dueDate: invoice.dueDate,
    notes: invoice.notes ?? "",
    lines: mappedLines,
  };
}

function isKnownInvoicePath(field: string): field is Path<InvoiceFormValues> {
  if (
    field === "clientId" ||
    field === "issueDate" ||
    field === "dueDate" ||
    field === "notes" ||
    field === "lines"
  ) {
    return true;
  }
  return /^lines\.\d+\.(description|quantity|unitPriceHt|taxRateId)$/.test(
    field,
  );
}

interface InvoiceDraftFormProps {
  invoice?: Invoice;
  clients: readonly Client[];
  taxRates: readonly TaxRate[];
}

function InvoiceDraftForm({
  invoice,
  clients,
  taxRates,
}: InvoiceDraftFormProps) {
  const navigate = useNavigate();
  const clientSelectId = useId();
  const notesId = useId();
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const createMutation = useCreateInvoiceMutation();
  const updateMutation = useUpdateInvoiceMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const defaultTaxRateId = taxRates[0] ? String(taxRates[0].id) : "";

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: mapInvoiceToFormValues(invoice, defaultTaxRateId),
  });

  // Conserve le client archivé s'il est déjà rattaché au brouillon existant
  const existingClient =
    invoice && "id" in invoice.client ? invoice.client : null;
  const selectableClients =
    existingClient && !clients.some((c) => c.id === existingClient.id)
      ? [existingClient, ...clients]
      : clients;

  const onSubmit = async (values: InvoiceFormValues): Promise<void> => {
    setServerErrors([]);
    setSavedMessage(null);

    const linesPayload: LineInput[] = values.lines.map((line) => ({
      description: line.description.trim(),
      quantity: line.quantity.trim(),
      unitPriceHt: line.unitPriceHt.trim(),
      taxRateId: Number(line.taxRateId),
    }));

    const notesTrimmed = values.notes.trim();

    try {
      if (invoice) {
        const updated = await updateMutation.mutateAsync({
          id: invoice.id,
          input: {
            clientId: Number(values.clientId),
            issueDate: values.issueDate,
            dueDate: values.dueDate,
            notes: notesTrimmed.length > 0 ? notesTrimmed : null,
            lines: linesPayload,
          },
        });
        reset(mapInvoiceToFormValues(updated, defaultTaxRateId));
        setSavedMessage("Brouillon enregistré avec les totaux du serveur.");
      } else {
        const created = await createMutation.mutateAsync({
          clientId: Number(values.clientId),
          issueDate: values.issueDate,
          dueDate: values.dueDate,
          notes: notesTrimmed.length > 0 ? notesTrimmed : null,
          lines: linesPayload,
        });
        void navigate(`/invoices/${created.id}/edit`, { replace: true });
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        const summary: string[] = [err.message];
        for (const detail of err.details) {
          if (isKnownInvoicePath(detail.field)) {
            setError(detail.field, { message: detail.message });
          } else {
            summary.push(detail.message);
          }
        }
        setServerErrors(summary);
      } else {
        setServerErrors(["Impossible d'enregistrer la facture."]);
      }
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      noValidate
      className="space-y-6"
    >
      <LiveNotification
        message={savedMessage}
        onClose={() => setSavedMessage(null)}
      />

      <FormErrorSummary errors={serverErrors} />

      <div className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-1">
          <label
            htmlFor={clientSelectId}
            className="block text-sm font-medium text-foreground"
          >
            Client
            <span className="ml-1 text-destructive" aria-hidden="true">
              *
            </span>
          </label>
          <select
            id={clientSelectId}
            disabled={isSubmitting}
            aria-invalid={errors.clientId ? true : undefined}
            aria-describedby={
              errors.clientId ? `${clientSelectId}-error` : undefined
            }
            {...register("clientId")}
            className={`block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong ${
              errors.clientId ? "border-destructive" : "border-input"
            }`}
          >
            <option value="">Sélectionner un client…</option>
            {selectableClients.map((client) => (
              <option key={client.id} value={String(client.id)}>
                {client.name}
                {client.isArchived ? " (archivé)" : ""}
              </option>
            ))}
          </select>
          {errors.clientId?.message && (
            <p
              id={`${clientSelectId}-error`}
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.clientId.message}
            </p>
          )}
        </div>

        <FormField
          label="Date d'émission"
          type="date"
          required
          disabled={isSubmitting}
          error={errors.issueDate?.message}
          {...register("issueDate")}
        />

        <FormField
          label="Date d'échéance"
          type="date"
          required
          disabled={isSubmitting}
          error={errors.dueDate?.message}
          {...register("dueDate")}
        />
      </div>

      <DocumentLinesEditor
        control={control}
        register={register}
        errors={errors}
        taxRates={taxRates}
        currency={invoice?.currency ?? "XAF"}
        isDirty={isDirty || !invoice}
        serverTotals={
          invoice
            ? {
                totalHt: invoice.totalHt,
                totalVat: invoice.totalVat,
                totalTtc: invoice.totalTtc,
              }
            : null
        }
        disabled={isSubmitting}
      />

      <div className="space-y-1.5 rounded-lg border border-border bg-card p-4">
        <label
          htmlFor={notesId}
          className="block text-sm font-medium text-foreground"
        >
          Notes / Conditions de paiement
        </label>
        <textarea
          id={notesId}
          rows={3}
          disabled={isSubmitting}
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby={errors.notes ? `${notesId}-error` : undefined}
          {...register("notes")}
          className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        />
        {errors.notes?.message && (
          <p
            id={`${notesId}-error`}
            role="alert"
            className="text-xs font-medium text-destructive"
          >
            {errors.notes.message}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to={invoice ? `/invoices/${invoice.id}` : "/invoices"}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{invoice ? "Voir le détail" : "Retour aux factures"}</span>
        </Link>

        <Button
          type="submit"
          isLoading={isSubmitting}
          loadingText="Enregistrement…"
        >
          {invoice ? "Enregistrer le brouillon" : "Créer le brouillon"}
        </Button>
      </div>
    </form>
  );
}

export function InvoiceFormPage() {
  const { id } = useParams<{ id: string }>();
  const invoiceId = id ? Number(id) : undefined;
  const isEditMode = typeof invoiceId === "number" && !Number.isNaN(invoiceId);

  useDocumentTitle(isEditMode ? "Modifier la facture" : "Nouvelle facture");

  const invoiceQuery = useInvoiceQuery(isEditMode ? invoiceId : undefined);
  const clientsQuery = useClientsQuery({ archived: false, page: 1, limit: 100 });
  const taxRatesQuery = useTaxRatesQuery();

  const isLoading =
    clientsQuery.isPending ||
    taxRatesQuery.isPending ||
    (isEditMode && invoiceQuery.isPending);

  if (isLoading) {
    return (
      <div role="status" aria-live="polite" className="space-y-4">
        <span className="sr-only">Chargement du formulaire…</span>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (isEditMode && invoiceQuery.isError) {
    return (
      <ErrorState
        message={
          invoiceQuery.error instanceof ApiError
            ? invoiceQuery.error.message
            : "Impossible de charger cette facture."
        }
        onRetry={() => void invoiceQuery.refetch()}
      />
    );
  }

  if (clientsQuery.isError || taxRatesQuery.isError) {
    return (
      <ErrorState
        message="Impossible de charger les clients ou les taux de TVA."
        onRetry={() => {
          void clientsQuery.refetch();
          void taxRatesQuery.refetch();
        }}
      />
    );
  }

  const invoice = isEditMode ? invoiceQuery.data : undefined;

  if (invoice && invoice.status !== "BROUILLON") {
    return (
      <section className="space-y-4 rounded-lg border border-border bg-card p-6">
        <div className="flex items-center gap-2 text-foreground">
          <Lock className="h-5 w-5 text-primary-strong" aria-hidden="true" />
          <h1 className="text-xl font-bold">Facture verrouillée</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Cette facture a déjà été envoyée ({invoice.number}). Conformément aux
          règles de facturation, elle ne peut plus être modifiée.
        </p>
        <Link
          to={`/invoices/${invoice.id}`}
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Consulter la facture
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {invoice ? `Modifier brouillon #${invoice.id}` : "Nouvelle facture"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Renseignez le client, les dates et au moins une ligne de facturation.
        </p>
      </div>

      <InvoiceDraftForm
        key={invoice ? `edit-${invoice.id}` : "create"}
        invoice={invoice}
        clients={clientsQuery.data?.items ?? []}
        taxRates={taxRatesQuery.data ?? []}
      />
    </section>
  );
}