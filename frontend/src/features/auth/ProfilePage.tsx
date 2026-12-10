import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ApiError } from "@/api/client";
import { useMeQuery, useUpdateProfileMutation } from "@/api/auth";
import type { UpdateUserInput } from "@/api/types";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { FormField } from "@/components/FormField";
import { LiveNotification } from "@/components/LiveNotification";
import { Skeleton } from "@/components/Skeleton";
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
  const { setUser } = useAuth();
  const { data: me, isLoading, isError, error, refetch } = useMeQuery(true);
  const updateMutation = useUpdateProfileMutation();

  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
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
      <section className="mx-auto max-w-2xl space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full" />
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
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Profil de l&apos;entreprise
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ces informations apparaîtront en en-tête de vos factures et proformas
          (devise par défaut : XAF).
        </p>
      </div>

      <LiveNotification
        message={successMessage}
        onClose={() => setSuccessMessage(null)}
      />

      <form
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        noValidate
        className="space-y-4 rounded-lg border border-border bg-card p-6 shadow-sm"
      >
        <FormErrorSummary errors={serverErrors} />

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
            autoComplete="country-name"
            error={errors.country?.message}
            {...register("country")}
          />
        </div>

        <FormField
          label="Téléphone"
          type="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register("phone")}
        />

        <div className="pt-2">
          <Button
            type="submit"
            isLoading={isSubmitting || updateMutation.isPending}
            loadingText="Enregistrement…"
          >
            Enregistrer les modifications
          </Button>
        </div>
      </form>
    </section>
  );
}
