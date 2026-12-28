import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X } from "lucide-react";
import { ApiError } from "@/api/client";
import {
  useCreateClientMutation,
  useUpdateClientMutation,
  type ClientInput,
} from "@/api/clients";
import type { Client } from "@/api/types";
import { Button } from "@/components/Button";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { FormField } from "@/components/FormField";

const clientSchema = z.object({
  type: z.enum(["PARTICULIER", "ENTREPRISE"]),
  name: z
    .string()
    .trim()
    .min(1, "Le nom du client est obligatoire.")
    .max(200, "200 caractères maximum."),
  email: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Adresse email invalide.",
    ),
  niu: z.string().trim().max(50, "50 caractères maximum."),
  phone: z.string().trim().max(30, "30 caractères maximum."),
  address: z.string().trim().max(255, "255 caractères maximum."),
  city: z.string().trim().max(100, "100 caractères maximum."),
  country: z.string().trim().max(100, "100 caractères maximum."),
});

type ClientFormValues = z.infer<typeof clientSchema>;

function toNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getDefaultValues(client: Client | null): ClientFormValues {
  if (!client) {
    return {
      type: "ENTREPRISE",
      name: "",
      email: "",
      niu: "",
      phone: "",
      address: "",
      city: "",
      country: "Cameroun",
    };
  }
  return {
    type: client.type,
    name: client.name,
    email: client.email ?? "",
    niu: client.niu ?? "",
    phone: client.phone ?? "",
    address: client.address ?? "",
    city: client.city ?? "",
    country: client.country ?? "",
  };
}

interface ClientFormDialogProps {
  open: boolean;
  client: Client | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const KNOWN_FIELDS = new Set<keyof ClientFormValues>([
  "type",
  "name",
  "email",
  "niu",
  "phone",
  "address",
  "city",
  "country",
]);

function ClientFormDialogContent({
  client,
  onClose,
  onSaved,
}: Omit<ClientFormDialogProps, "open">) {
  const titleId = useId();
  const typeId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [serverErrors, setServerErrors] = useState<string[]>([]);

  const createMutation = useCreateClientMutation();
  const updateMutation = useUpdateClientMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: getDefaultValues(client),
  });

  const selectedType = useWatch({ control, name: "type" });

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

  const onSubmit = async (values: ClientFormValues): Promise<void> => {
    setServerErrors([]);
    const payload: ClientInput = {
      type: values.type,
      name: values.name.trim(),
      email: toNullable(values.email),
      niu: toNullable(values.niu),
      phone: toNullable(values.phone),
      address: toNullable(values.address),
      city: toNullable(values.city),
      country: toNullable(values.country),
    };

    try {
      if (client) {
        await updateMutation.mutateAsync({ id: client.id, input: payload });
        onSaved(`Client « ${payload.name} » mis à jour.`);
      } else {
        await createMutation.mutateAsync(payload);
        onSaved(`Client « ${payload.name} » créé.`);
      }
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        const summary: string[] = [err.message];
        for (const detail of err.details) {
          if (KNOWN_FIELDS.has(detail.field as keyof ClientFormValues)) {
            setError(detail.field as keyof ClientFormValues, {
              message: detail.message,
            });
          } else {
            summary.push(detail.message);
          }
        }
        setServerErrors(summary);
      } else {
        setServerErrors(["Une erreur inattendue est survenue."]);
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
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-md"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <h2 id={titleId} className="text-lg font-semibold text-foreground">
            {client ? "Modifier le client" : "Nouveau client"}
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
          className="mt-4 space-y-4"
        >
          <FormErrorSummary errors={serverErrors} />

          <div className="space-y-1.5">
            <label
              htmlFor={typeId}
              className="block text-sm font-medium text-foreground"
            >
              Type de client
              <span className="ml-1 text-destructive" aria-hidden="true">
                *
              </span>
            </label>
            <select
              id={typeId}
              {...register("type")}
              className="block min-h-11 w-full rounded-md border border-input bg-card px-3 py-2 text-base text-foreground focus-visible:border-primary-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
            >
              <option value="ENTREPRISE">Entreprise (B2B)</option>
              <option value="PARTICULIER">Particulier (B2C)</option>
            </select>
          </div>

          <FormField
            label={
              selectedType === "ENTREPRISE"
                ? "Raison sociale"
                : "Nom complet"
            }
            required
            error={errors.name?.message}
            {...register("name")}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Email"
              type="email"
              error={errors.email?.message}
              {...register("email")}
            />
            <FormField
              label="Téléphone"
              type="tel"
              error={errors.phone?.message}
              {...register("phone")}
            />
          </div>

          <FormField
            label="NIU"
            hint={
              selectedType === "ENTREPRISE"
                ? "Requis pour les factures B2B conformes."
                : "Facultatif pour un particulier."
            }
            error={errors.niu?.message}
            {...register("niu")}
          />

          <FormField
            label="Adresse"
            error={errors.address?.message}
            {...register("address")}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Ville"
              error={errors.city?.message}
              {...register("city")}
            />
            <FormField
              label="Pays"
              error={errors.country?.message}
              {...register("country")}
            />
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
              {client ? "Enregistrer" : "Créer le client"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ClientFormDialog({
  open,
  client,
  onClose,
  onSaved,
}: ClientFormDialogProps) {
  if (!open) {
    return null;
  }

  return (
    <ClientFormDialogContent
      key={client ? `edit-${client.id}` : "create"}
      client={client}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}