import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Decimal from "decimal.js";
import { Wand2, X } from "lucide-react";
import { ApiError } from "@/api/client";
import { useClientsQuery } from "@/api/clients";
import { useInvoicesQuery } from "@/api/invoices";
import {
  useCreatePaymentMutation,
  type CreatePaymentAllocationInput,
} from "@/api/payments";
import type { PaymentMethod } from "@/api/types";
import { Button } from "@/components/Button";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { FormField } from "@/components/FormField";
import { MoneyText } from "@/components/MoneyText";
import { Skeleton } from "@/components/Skeleton";
import { formatDateFr, todayDoualaIso } from "@/lib/date";
import {
  computeAutoAllocations,
  getUnpaidClientInvoices,
  parseDecimalSafe,
  sumAllocations,
} from "./allocation";

const AMOUNT_REGEX = /^\d{1,13}(\.\d{1,2})?$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: "MOBILE_MONEY", label: "Mobile Money" },
  { value: "VIREMENT", label: "Virement bancaire" },
  { value: "ESPECES", label: "Espèces" },
  { value: "CHEQUE", label: "Chèque" },
  { value: "AUTRE", label: "Autre" },
];

const paymentSchema = z.object({
  clientId: z.string().min(1, "Sélectionnez un client."),
  paymentDate: z.string().regex(DATE_REGEX, "Format attendu : AAAA-MM-JJ."),
  amount: z
    .string()
    .trim()
    .regex(AMOUNT_REGEX, "Montant positif à 2 décimales maximum.")
    .refine((val) => {
      const dec = parseDecimalSafe(val);
      return dec !== null && dec.gt(0);
    }, "Le montant doit être supérieur à 0."),
  method: z.enum(["VIREMENT", "ESPECES", "MOBILE_MONEY", "CHEQUE", "AUTRE"]),
});

type PaymentFormValues = z.infer<typeof paymentSchema>;

interface PaymentFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function PaymentFormDialogContent({
  onClose,
  onSaved,
}: Omit<PaymentFormDialogProps, "open">) {
  const titleId = useId();
  const clientIdField = useId();
  const methodIdField = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [allocationsMap, setAllocationsMap] = useState<Record<number, string>>(
    {},
  );
  const [allocationErrors, setAllocationErrors] = useState<
    Record<number, string>
  >({});
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const clientsQuery = useClientsQuery({
    archived: false,
    page: 1,
    limit: 100,
  });
  const createMutation = useCreatePaymentMutation();
  const isSubmitting = createMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      clientId: "",
      paymentDate: todayDoualaIso(),
      amount: "",
      method: "MOBILE_MONEY",
    },
  });

  const selectedClientIdStr = useWatch({ control, name: "clientId" });
  const announcedAmountStr = useWatch({ control, name: "amount" });
  const selectedClientId = selectedClientIdStr
    ? Number(selectedClientIdStr)
    : undefined;

  const clientInvoicesQuery = useInvoicesQuery({
    clientId: selectedClientId,
    status: "ENVOYEE",
    page: 1,
    limit: 100,
  });

  const unpaidInvoices =
    selectedClientId && clientInvoicesQuery.data
      ? getUnpaidClientInvoices(clientInvoicesQuery.data.items)
      : [];

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !isSubmitting) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) {
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isSubmitting, onClose]);

  const announcedDecimal = parseDecimalSafe(announcedAmountStr ?? "");
  const totalAllocated = sumAllocations(unpaidInvoices, allocationsMap);
  const difference = announcedDecimal
    ? announcedDecimal.minus(totalAllocated).toDecimalPlaces(2)
    : null;

  const handleAutoAllocate = (): void => {
    setAllocationErrors({});
    setServerErrors([]);
    const next = computeAutoAllocations(unpaidInvoices, announcedAmountStr);
    setAllocationsMap(next);
  };

  const handleAllocationChange = (invoiceId: number, value: string): void => {
    setAllocationsMap((prev) => ({ ...prev, [invoiceId]: value }));
    setAllocationErrors((prev) => {
      if (!(invoiceId in prev)) {
        return prev;
      }
      const copy = { ...prev };
      delete copy[invoiceId];
      return copy;
    });
  };

  const onSubmit = async (values: PaymentFormValues): Promise<void> => {
    setServerErrors([]);
    setAllocationErrors({});

    const nextAllocErrors: Record<number, string> = {};
    const payloadAllocations: CreatePaymentAllocationInput[] = [];
    let sum = new Decimal(0);

    for (const invoice of unpaidInvoices) {
      const raw = (allocationsMap[invoice.id] ?? "").trim();
      if (raw === "" || raw === "0" || raw === "0.00") {
        continue;
      }
      const dec = parseDecimalSafe(raw);
      if (!dec || dec.lte(0)) {
        nextAllocErrors[invoice.id] =
          "Montant positif à 2 décimales maximum.";
        continue;
      }
      const balance = parseDecimalSafe(invoice.payment?.balance ?? "0.00");
      if (balance && dec.gt(balance)) {
        nextAllocErrors[invoice.id] =
          `Dépasse le solde (${invoice.payment?.balance ?? "0.00"}).`;
        continue;
      }
      sum = sum.plus(dec);
      payloadAllocations.push({
        invoiceId: invoice.id,
        amount: dec.toFixed(2),
      });
    }

    const expectedAmount = parseDecimalSafe(values.amount);
    const localSummary: string[] = [];

    if (payloadAllocations.length === 0) {
      localSummary.push(
        "Répartissez le paiement sur au moins une facture impayée.",
      );
    } else if (expectedAmount && !sum.equals(expectedAmount)) {
      localSummary.push(
        `La somme répartie (${sum.toFixed(2)} XAF) doit égaler le montant du paiement (${expectedAmount.toFixed(2)} XAF).`,
      );
    }

    if (Object.keys(nextAllocErrors).length > 0 || localSummary.length > 0) {
      setAllocationErrors(nextAllocErrors);
      setServerErrors(localSummary);
      return;
    }

    try {
      const result = await createMutation.mutateAsync({
        clientId: Number(values.clientId),
        paymentDate: values.paymentDate,
        amount: expectedAmount ? expectedAmount.toFixed(2) : values.amount,
        method: values.method,
        allocations: payloadAllocations,
      });
      onSaved(
        `Paiement de ${result.payment.amount} XAF enregistré (${result.payment.allocations.length} facture(s) mise(s) à jour).`,
      );
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        const summary: string[] = [err.message];
        const serverAllocErrors: Record<number, string> = {};

        for (const detail of err.details) {
          if (detail.field === "amount") {
            setError("amount", { message: detail.message });
          } else if (detail.field === "clientId") {
            setError("clientId", { message: detail.message });
          } else if (detail.field === "paymentDate") {
            setError("paymentDate", { message: detail.message });
          } else if (detail.field === "method") {
            setError("method", { message: detail.message });
          } else {
            const match = /^allocations\.(\d+)\.(amount|invoiceId)$/.exec(
              detail.field,
            );
            if (match) {
              const idx = Number(match[1]);
              const target = payloadAllocations[idx];
              if (target) {
                serverAllocErrors[target.invoiceId] = detail.message;
              }
            }
            summary.push(detail.message);
          }
        }
        setAllocationErrors(serverAllocErrors);
        setServerErrors(summary);
      } else {
        setServerErrors(["Impossible d'enregistrer le paiement."]);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={() => {
        if (!isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-md"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <h2 id={titleId} className="text-lg font-semibold text-foreground">
            Enregistrer un paiement
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          noValidate
          className="mt-4 space-y-5"
        >
          <FormErrorSummary errors={serverErrors} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor={clientIdField}
                className="block text-sm font-medium text-foreground"
              >
                Client
                <span className="ml-1 text-destructive" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id={clientIdField}
                disabled={isSubmitting || clientsQuery.isPending}
                aria-invalid={errors.clientId ? true : undefined}
                aria-describedby={
                  errors.clientId ? `${clientIdField}-error` : undefined
                }
                {...register("clientId", {
                  onChange: () => {
                    setAllocationsMap({});
                    setAllocationErrors({});
                  },
                })}
                className={`block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong ${
                  errors.clientId ? "border-destructive" : "border-input"
                }`}
              >
                <option value="">Sélectionner un client…</option>
                {(clientsQuery.data?.items ?? []).map((client) => (
                  <option key={client.id} value={String(client.id)}>
                    {client.name}
                  </option>
                ))}
              </select>
              {errors.clientId?.message && (
                <p
                  id={`${clientIdField}-error`}
                  role="alert"
                  className="text-xs font-medium text-destructive"
                >
                  {errors.clientId.message}
                </p>
              )}
            </div>

            <FormField
              label="Date de paiement"
              type="date"
              required
              disabled={isSubmitting}
              error={errors.paymentDate?.message}
              {...register("paymentDate")}
            />

            <FormField
              label="Montant du paiement (XAF)"
              type="text"
              inputMode="decimal"
              placeholder="50000.00"
              required
              disabled={isSubmitting}
              error={errors.amount?.message}
              {...register("amount")}
            />

            <div className="space-y-1.5">
              <label
                htmlFor={methodIdField}
                className="block text-sm font-medium text-foreground"
              >
                Méthode de paiement
                <span className="ml-1 text-destructive" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id={methodIdField}
                disabled={isSubmitting}
                aria-invalid={errors.method ? true : undefined}
                {...register("method")}
                className="block min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Répartition sur les factures */}
          <div className="space-y-3 rounded-lg border border-border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Répartition sur les factures impayées
              </h3>
              <Button
                type="button"
                variant="outline"
                disabled={
                  isSubmitting ||
                  unpaidInvoices.length === 0 ||
                  !announcedDecimal ||
                  announcedDecimal.lte(0)
                }
                onClick={handleAutoAllocate}
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>Répartir automatiquement</span>
              </Button>
            </div>

            {!selectedClientId ? (
              <p className="text-sm text-muted-foreground">
                Sélectionnez un client pour afficher ses factures envoyées non
                soldées.
              </p>
            ) : clientInvoicesQuery.isPending ? (
              <div role="status" aria-live="polite" className="space-y-2">
                <span className="sr-only">
                  Chargement des factures impayées…
                </span>
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : unpaidInvoices.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucune facture envoyée avec un solde restant pour ce client.
              </p>
            ) : (
              <ul className="space-y-3">
                {unpaidInvoices.map((invoice) => {
                  const inputId = `alloc-${invoice.id}`;
                  const errMsg = allocationErrors[invoice.id];
                  const balance = invoice.payment?.balance ?? "0.00";
                  return (
                    <li
                      key={invoice.id}
                      className="flex flex-col gap-2 rounded-md border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <label
                          htmlFor={inputId}
                          className="block font-semibold text-foreground"
                        >
                          {invoice.number ?? `Facture #${invoice.id}`}
                        </label>
                        <p className="text-xs text-muted-foreground">
                          Échéance : {formatDateFr(invoice.dueDate)} • Solde dû
                          :{" "}
                          <MoneyText
                            amount={balance}
                            currency={invoice.currency}
                            className="font-semibold text-foreground"
                          />
                        </p>
                      </div>

                      <div className="w-full sm:w-44">
                        <input
                          id={inputId}
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          disabled={isSubmitting}
                          value={allocationsMap[invoice.id] ?? ""}
                          onChange={(e) =>
                            handleAllocationChange(invoice.id, e.target.value)
                          }
                          aria-invalid={errMsg ? true : undefined}
                          aria-describedby={
                            errMsg ? `${inputId}-error` : undefined
                          }
                          className={`block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-right text-sm text-foreground tabular-nums focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong ${
                            errMsg ? "border-destructive" : "border-input"
                          }`}
                        />
                        {errMsg && (
                          <p
                            id={`${inputId}-error`}
                            role="alert"
                            className="mt-1 text-xs font-medium text-destructive"
                          >
                            {errMsg}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Annonce sobre du total réparti */}
            <div
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm"
            >
              <span className="text-muted-foreground">
                Total réparti :{" "}
                <strong className="text-foreground tabular-nums">
                  <MoneyText amount={totalAllocated.toFixed(2)} />
                </strong>
              </span>
              {announcedDecimal && (
                <span className="text-muted-foreground">
                  Montant annoncé :{" "}
                  <strong className="text-foreground tabular-nums">
                    <MoneyText amount={announcedDecimal.toFixed(2)} />
                  </strong>
                  {difference && !difference.isZero() && (
                    <span className="ml-2 font-medium text-destructive">
                      (Reste à répartir :{" "}
                      <MoneyText amount={difference.toFixed(2)} />)
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              loadingText="Enregistrement…"
            >
              Enregistrer le paiement
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PaymentFormDialog({
  open,
  onClose,
  onSaved,
}: PaymentFormDialogProps) {
  if (!open) {
    return null;
  }

  return <PaymentFormDialogContent onClose={onClose} onSaved={onSaved} />;
}