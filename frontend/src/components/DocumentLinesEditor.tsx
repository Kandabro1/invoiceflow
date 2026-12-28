import {
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import type { TaxRate } from "@/api/types";
import { Button } from "@/components/Button";
import { MoneyText } from "@/components/MoneyText";
import {
  calculateDocumentPreview,
  calculateLinePreview,
} from "@/lib/documentTotals";

export interface DocumentLineFormValue {
  description: string;
  quantity: string;
  unitPriceHt: string;
  taxRateId: string;
}

export interface DocumentWithLinesForm {
  lines: DocumentLineFormValue[];
}

interface DocumentLinesEditorProps<TForm extends DocumentWithLinesForm> {
  control: Control<TForm>;
  register: UseFormRegister<TForm>;
  errors: FieldErrors<TForm>;
  taxRates: readonly TaxRate[];
  currency: string;
  isDirty: boolean;
  serverTotals?: {
    totalHt: string;
    totalVat: string;
    totalTtc: string;
  } | null;
  disabled?: boolean;
}

export function DocumentLinesEditor<TForm extends DocumentWithLinesForm>({
  control,
  register,
  errors,
  taxRates,
  currency,
  isDirty,
  serverTotals,
  disabled = false,
}: DocumentLinesEditorProps<TForm>) {
  // Cast contrôlé pour compatibilité générique avec react-hook-form
  const typedControl = control as unknown as Control<DocumentWithLinesForm>;
  const typedRegister =
    register as unknown as UseFormRegister<DocumentWithLinesForm>;
  const lineErrors = (errors as FieldErrors<DocumentWithLinesForm>).lines;

  const { fields, append, remove } = useFieldArray({
    control: typedControl,
    name: "lines",
  });

  const watchedLines = useWatch({
    control: typedControl,
    name: "lines",
  });

  const rateById = new Map<string, string>(
    taxRates.map((tr) => [String(tr.id), tr.rate]),
  );

  const previewInputs = (watchedLines ?? []).map((line) => ({
    quantity: line?.quantity ?? "0",
    unitPriceHt: line?.unitPriceHt ?? "0",
    ratePercent: rateById.get(line?.taxRateId ?? "") ?? "0",
  }));

  const showServerTotals = !isDirty && serverTotals != null;
  const displayedTotals = showServerTotals
    ? serverTotals
    : calculateDocumentPreview(previewInputs);

  const defaultTaxRateId = taxRates[0] ? String(taxRates[0].id) : "";

  const handleAddLine = (): void => {
    append({
      description: "",
      quantity: "1.000",
      unitPriceHt: "0.00",
      taxRateId: defaultTaxRateId,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">
          Lignes du document
        </h2>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || taxRates.length === 0}
          onClick={handleAddLine}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Ajouter une ligne</span>
        </Button>
      </div>

      {typeof lineErrors?.message === "string" && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {lineErrors.message}
        </p>
      )}

      <div className="space-y-3">
        {fields.map((field, index) => {
          const rowErrors = lineErrors?.[index];
          const descId = `line-${index}-description`;
          const qtyId = `line-${index}-quantity`;
          const priceId = `line-${index}-unitPriceHt`;
          const taxId = `line-${index}-taxRateId`;

          const preview = calculateLinePreview(
            previewInputs[index] ?? {
              quantity: "0",
              unitPriceHt: "0",
              ratePercent: "0",
            },
          );

          return (
            <fieldset
              key={field.id}
              className="rounded-lg border border-border bg-card p-4"
            >
              <legend className="px-1 text-xs font-semibold uppercase text-muted-foreground">
                Ligne {index + 1}
              </legend>

              <div className="grid gap-3 md:grid-cols-12">
                <div className="space-y-1 md:col-span-5">
                  <label
                    htmlFor={descId}
                    className="block text-sm font-medium text-foreground"
                  >
                    Description
                    <span className="ml-1 text-destructive" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id={descId}
                    type="text"
                    disabled={disabled}
                    aria-invalid={rowErrors?.description ? true : undefined}
                    aria-describedby={
                      rowErrors?.description ? `${descId}-error` : undefined
                    }
                    {...typedRegister(`lines.${index}.description`)}
                    className={`block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong ${
                      rowErrors?.description
                        ? "border-destructive"
                        : "border-input"
                    }`}
                  />
                  {rowErrors?.description?.message && (
                    <p
                      id={`${descId}-error`}
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {rowErrors.description.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label
                    htmlFor={qtyId}
                    className="block text-sm font-medium text-foreground"
                  >
                    Quantité
                    <span className="ml-1 text-destructive" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id={qtyId}
                    type="text"
                    inputMode="decimal"
                    disabled={disabled}
                    aria-invalid={rowErrors?.quantity ? true : undefined}
                    aria-describedby={
                      rowErrors?.quantity ? `${qtyId}-error` : undefined
                    }
                    {...typedRegister(`lines.${index}.quantity`)}
                    className={`block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground tabular-nums focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong ${
                      rowErrors?.quantity
                        ? "border-destructive"
                        : "border-input"
                    }`}
                  />
                  {rowErrors?.quantity?.message && (
                    <p
                      id={`${qtyId}-error`}
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {rowErrors.quantity.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label
                    htmlFor={priceId}
                    className="block text-sm font-medium text-foreground"
                  >
                    Prix unit. HT
                    <span className="ml-1 text-destructive" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id={priceId}
                    type="text"
                    inputMode="decimal"
                    disabled={disabled}
                    aria-invalid={rowErrors?.unitPriceHt ? true : undefined}
                    aria-describedby={
                      rowErrors?.unitPriceHt ? `${priceId}-error` : undefined
                    }
                    {...typedRegister(`lines.${index}.unitPriceHt`)}
                    className={`block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground tabular-nums focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong ${
                      rowErrors?.unitPriceHt
                        ? "border-destructive"
                        : "border-input"
                    }`}
                  />
                  {rowErrors?.unitPriceHt?.message && (
                    <p
                      id={`${priceId}-error`}
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {rowErrors.unitPriceHt.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label
                    htmlFor={taxId}
                    className="block text-sm font-medium text-foreground"
                  >
                    TVA
                    <span className="ml-1 text-destructive" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <select
                    id={taxId}
                    disabled={disabled}
                    aria-invalid={rowErrors?.taxRateId ? true : undefined}
                    aria-describedby={
                      rowErrors?.taxRateId ? `${taxId}-error` : undefined
                    }
                    {...typedRegister(`lines.${index}.taxRateId`)}
                    className={`block min-h-11 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong ${
                      rowErrors?.taxRateId
                        ? "border-destructive"
                        : "border-input"
                    }`}
                  >
                    {taxRates.map((rate) => (
                      <option key={rate.id} value={String(rate.id)}>
                        {rate.code} ({rate.rate} %)
                      </option>
                    ))}
                  </select>
                  {rowErrors?.taxRateId?.message && (
                    <p
                      id={`${taxId}-error`}
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {rowErrors.taxRateId.message}
                    </p>
                  )}
                </div>

                <div className="flex items-end justify-end md:col-span-1">
                  <button
                    type="button"
                    disabled={disabled || fields.length <= 1}
                    onClick={() => remove(index)}
                    aria-label={`Supprimer la ligne ${index + 1}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border bg-background text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap justify-end gap-4 text-xs text-muted-foreground">
                <span>
                  Aperçu HT :{" "}
                  <MoneyText amount={preview.totalHt} currency={currency} />
                </span>
                <span>
                  TVA :{" "}
                  <MoneyText amount={preview.totalVat} currency={currency} />
                </span>
                <span className="font-semibold text-foreground">
                  TTC :{" "}
                  <MoneyText amount={preview.totalTtc} currency={currency} />
                </span>
              </div>
            </fieldset>
          );
        })}
      </div>

      {/* Résumé des totaux */}
      <div className="rounded-lg border border-border bg-elevated p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <span className="text-sm font-semibold text-foreground">
            {showServerTotals
              ? "Totaux enregistrés (serveur)"
              : "Aperçu des totaux (calcul local)"}
          </span>
          {!showServerTotals && (
            <span className="rounded-full border border-primary-strong/40 bg-card px-2.5 py-0.5 text-xs font-medium text-primary-strong">
              Aperçu
            </span>
          )}
        </div>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
          <div className="flex justify-between sm:block">
            <dt className="text-muted-foreground">Total HT</dt>
            <dd className="font-semibold text-foreground">
              <MoneyText amount={displayedTotals.totalHt} currency={currency} />
            </dd>
          </div>
          <div className="flex justify-between sm:block">
            <dt className="text-muted-foreground">Total TVA</dt>
            <dd className="font-semibold text-foreground">
              <MoneyText
                amount={displayedTotals.totalVat}
                currency={currency}
              />
            </dd>
          </div>
          <div className="flex justify-between sm:block">
            <dt className="text-muted-foreground">Total TTC</dt>
            <dd className="text-base font-bold text-primary-strong">
              <MoneyText
                amount={displayedTotals.totalTtc}
                currency={currency}
              />
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}