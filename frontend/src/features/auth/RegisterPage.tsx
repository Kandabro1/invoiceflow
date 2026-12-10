import { useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "@/api/client";
import { Button } from "@/components/Button";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { FormField } from "@/components/FormField";
import { useAuth } from "./auth-context";

const registerSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Le nom de l'entreprise doit contenir au moins 2 caractères."),
  email: z
    .string()
    .trim()
    .min(1, "L'adresse e-mail est requise.")
    .email("Veuillez saisir une adresse e-mail valide."),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères."),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

function mapRegisterError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "EMAIL_ALREADY_USED") {
      return "Cette adresse e-mail est déjà utilisée par un autre compte.";
    }
    return error.message;
  }
  return "Impossible de créer le compte pour le moment. Vérifiez votre connexion.";
}

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const passwordId = useId();
  const passwordHintId = `${passwordId}-hint`;
  const passwordErrorId = `${passwordId}-error`;

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { companyName: "", email: "", password: "" },
  });

  const onSubmit = async (values: RegisterFormValues): Promise<void> => {
    setServerError(null);
    try {
      await registerUser(values);
      void navigate("/", { replace: true });
    } catch (error) {
      setServerError(mapRegisterError(error));
    }
  };

  const describedBy =
    [passwordHintId, errors.password ? passwordErrorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <section className="mx-auto max-w-md py-8">
      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-foreground">Créer un compte</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configurez votre entreprise pour émettre vos premières factures.
        </p>

        <form
          onSubmit={(event) => void handleSubmit(onSubmit)(event)}
          noValidate
          className="mt-6 space-y-4"
        >
          <FormErrorSummary errors={serverError ? [serverError] : []} />

          <FormField
            label="Nom de l'entreprise ou du freelance"
            type="text"
            autoComplete="organization"
            required
            error={errors.companyName?.message}
            {...register("companyName")}
          />

          <FormField
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            required
            error={errors.email?.message}
            {...register("email")}
          />

          <div className="space-y-1.5">
            <label
              htmlFor={passwordId}
              className="block text-sm font-medium text-foreground"
            >
              Mot de passe
              <span className="ml-1 text-destructive" aria-hidden="true">
                *
              </span>
            </label>
            <p id={passwordHintId} className="text-xs text-muted-foreground">
              Minimum 8 caractères.
            </p>

            <div className="relative flex items-center">
              <input
                id={passwordId}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={describedBy}
                className={`block min-h-11 w-full rounded-md border bg-card py-2 pr-12 pl-3 text-base text-foreground ${
                  errors.password ? "border-destructive" : "border-input"
                }`}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={
                  showPassword
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
                className="absolute right-1 inline-flex min-h-10 min-w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {errors.password && (
              <p
                id={passwordErrorId}
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            isLoading={isSubmitting}
            loadingText="Création du compte…"
            className="w-full"
          >
            Créer mon compte
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Déjà inscrit ?{" "}
          <Link
            to="/login"
            className="font-medium text-primary-strong underline underline-offset-4 hover:opacity-80"
          >
            Se connecter
          </Link>
        </p>
      </div>
    </section>
  );
}
