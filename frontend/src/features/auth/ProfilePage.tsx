import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2, Check, MapPin, ShieldCheck } from "lucide-react";
import { ApiError } from "@/api/client";
import { useMeQuery, useUpdateProfileMutation } from "@/api/auth";
import type { UpdateUserInput } from "@/api/types";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { FormField } from "@/components/FormField";
import { LiveNotification } from "@/components/LiveNotification";
import { Skeleton } from "@/components/Skeleton";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { useAuth } from "./auth-context";

const profileSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Le nom de l'entreprise doit contenir au moins 2 caractères."),
  legalForm: z.string().trim(),
  niu: z.string().trim(),
  rccm: z.string().trim(),
  vatRegime: z.string().trim(),
  address: z.string().trim(),
  city: z.string().trim(),
  country: z.string().trim(),
  phone: z.string().trim(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

function toNullable(value: string): string | null {
  return value.length > 0 ? value : null;
}

export function ProfilePage() {
  useDocumentTitle("Profil de l'entreprise");

  const { setUser } = useAuth();
  const { data: me, isLoading, isError, error, refetch } = useMeQuery(true);
  const updateMutation = useUpdateProfileMutation();

  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: me
      ? {
          companyName: me.companyName,
          legalForm: me.legalForm ?? "",
          niu: me.niu ?? "",
          rccm: me.rccm ?? "",
          vatRegime: me.vatRegime ?? "",
          address: me.address ?? "",
          city: me.city ?? "",
          country: me.country ?? "Cameroun",
          phone: me.phone ?? "",
        }
      : undefined,
  });

  if (isLoading) {
    return (
      <section
        role="status"
        aria-live="polite"
        className="mx-auto max-w-3xl space-y-6"
      >
        <span className="sr-only">Chargement du profil entreprise…</span>
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </section>
    );
  }

  if (isError || !me) {
    const message =
      error instanceof ApiError
        ? error.message
        : "Impossible de charger votre profil entreprise.";
    return <ErrorState message={message} onRetry={() => void refetch()} />;
  }

  const onSubmit = async (values: ProfileFormValues): Promise<void> => {
    setServerErrors([]);
    setSuccessMessage(null);

    const payload: UpdateUserInput = {
      companyName: values.companyName,
      legalForm: toNullable(values.legalForm),
      niu: toNullable(values.niu),
      rccm: toNullable(values.rccm),
      vatRegime: toNullable(values.vatRegime),
      address: toNullable(values.address),
      city: toNullable(values.city),
      country: toNullable(values.country),
      phone: toNullable(values.phone),
      defaultCurrency: "XAF",
    };

    try {
      const updated = await updateMutation.mutateAsync(payload);
      setUser(updated);
      setSuccessMessage("Profil entreprise enregistré avec succès.");
    } catch (err) {
      if (err instanceof ApiError) {
        const collected: string[] = [err.message];
        for (const detail of err.details) {
          if (detail.field in values) {
            setError(detail.field as keyof ProfileFormValues, {
              message: detail.message,
            });
          } else {
            collected.push(detail.message);
          }
        }
        setServerErrors(collected);
      } else {
        setServerErrors(["Impossible d'enregistrer le profil pour le moment."]);
      }
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {/* En-tête */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary-strong/30 bg-elevated text-primary-strong">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Profil de l&apos;entreprise
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Ces informations figurent en en-tête de vos proformas, factures et
              PDF.
            </p>
          </div>
        </div>

        <div className="inline-flex shrink-0 items-center self-start rounded-full border border-border bg-elevated px-3 py-1.5 text-xs font-semibold text-foreground sm:self-center">
          Devise : {me.defaultCurrency}
        </div>
      </div>

      <LiveNotification
        message={successMessage}
        onClose={() => setSuccessMessage(null)}
      />

      <form
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        noValidate
        className="space-y-6"
      >
        <FormErrorSummary errors={serverErrors} />

        {/* Section 1 : Identité & Mentions légales */}
        <fieldset className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <legend className="sr-only">Identité commerciale et fiscale</legend>
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <ShieldCheck
              className="h-5 w-5 text-primary-strong"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-foreground">
              Identité commerciale et fiscale
            </h2>
          </div>

          <FormField
            label="Raison sociale / Nom commercial"
            required
            error={errors.companyName?.message}
            {...register("companyName")}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Forme juridique"
              hint="Ex. : Entreprise individuelle, SARL, SAS"
              error={errors.legalForm?.message}
              {...register("legalForm")}
            />
            <FormField
              label="Régime TVA"
              hint="Ex. : Réel, Simplifié, Libératoire"
              error={errors.vatRegime?.message}
              {...register("vatRegime")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="NIU"
              hint="Numéro d'Identifiant Unique"
              error={errors.niu?.message}
              {...register("niu")}
            />
            <FormField
              label="RCCM"
              hint="Registre du Commerce et du Crédit Mobilier"
              error={errors.rccm?.message}
              {...register("rccm")}
            />
          </div>

          <p className="rounded-lg border border-border bg-elevated px-3.5 py-2.5 text-xs text-muted-foreground">
            Le NIU, le RCCM et le régime de TVA sont requis avant l&apos;envoi
            d&apos;une facture conforme.
          </p>
        </fieldset>

        {/* Section 2 : Coordonnées */}
        <fieldset className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <legend className="sr-only">Coordonnées de l&apos;entreprise</legend>
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <MapPin
              className="h-5 w-5 text-primary-strong"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-foreground">
              Coordonnées et contact
            </h2>
          </div>

          <FormField
            label="Adresse"
            autoComplete="street-address"
            error={errors.address?.message}
            {...register("address")}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Ville"
              hint="Ex. : Douala, Yaoundé"
              error={errors.city?.message}
              {...register("city")}
            />
            <FormField
              label="Pays"
              hint="Ex. : Cameroun"
              autoComplete="country-name"
              error={errors.country?.message}
              {...register("country")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Téléphone"
              type="tel"
              autoComplete="tel"
              error={errors.phone?.message}
              {...register("phone")}
            />
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">
                Email du compte
              </span>
              <p className="flex min-h-11 items-center rounded-md border border-border bg-elevated px-3 py-2 text-sm text-muted-foreground">
                {me.email}
              </p>
            </div>
          </div>
        </fieldset>

        {/* Barre d'action */}
        <div className="flex flex-col-reverse gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {isDirty
              ? "Vous avez des modifications non enregistrées."
              : "Profil à jour."}
          </p>
          <Button
            type="submit"
            isLoading={isSubmitting || updateMutation.isPending}
            loadingText="Enregistrement…"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Enregistrer les modifications</span>
          </Button>
        </div>
      </form>
    </section>
  );
}