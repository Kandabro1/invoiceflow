import { useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "@/api/client";
import { Button } from "@/components/Button";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { AuthSplitShell } from "./AuthSplitShell";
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
  const companyId = useId();
  const companyErrorId = `${companyId}-error`;
  const emailId = useId();
  const emailErrorId = `${emailId}-error`;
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
      void navigate("/dashboard", { replace: true });
    } catch (error) {
      setServerError(mapRegisterError(error));
    }
  };

  const passwordDescribedBy =
    [passwordHintId, errors.password ? passwordErrorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <AuthSplitShell
      illustrationPosition="right"
      title="Créer un compte"
      subtitle="Configurez votre entreprise pour émettre vos premières factures."
      asideTitle="Démarrez en quelques secondes"
      asideDescription="Renseignez votre raison sociale puis complétez vos identifiants NIU et RCCM depuis votre profil entreprise."
      footer={
        <>
          Déjà inscrit ?{" "}
          <Link
            to="/login"
            className="font-medium text-primary-strong underline underline-offset-4 hover:opacity-80"
          >
            Se connecter
          </Link>
        </>
      }
    >
      <form
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        noValidate
        className="space-y-5"
      >
        <FormErrorSummary errors={serverError ? [serverError] : []} />

        <div className="space-y-1.5">
          <label
            htmlFor={companyId}
            className="block text-sm font-medium text-foreground"
          >
            Nom de l&apos;entreprise ou du freelance
            <span className="ml-1 text-destructive" aria-hidden="true">
              *
            </span>
          </label>
          <div
            className={`rounded-2xl border bg-elevated/60 transition-colors focus-within:border-primary-strong focus-within:bg-card ${
              errors.companyName ? "border-destructive" : "border-input"
            }`}
          >
            <input
              id={companyId}
              type="text"
              autoComplete="organization"
              required
              aria-invalid={errors.companyName ? true : undefined}
              aria-describedby={errors.companyName ? companyErrorId : undefined}
              placeholder="Ex. : Studio Kmer SARL"
              className="block min-h-12 w-full rounded-2xl bg-transparent px-4 py-3 text-base text-foreground placeholder:text-muted-foreground"
              {...register("companyName")}
            />
          </div>
          {errors.companyName && (
            <p
              id={companyErrorId}
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.companyName.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={emailId}
            className="block text-sm font-medium text-foreground"
          >
            Adresse e-mail
            <span className="ml-1 text-destructive" aria-hidden="true">
              *
            </span>
          </label>
          <div
            className={`rounded-2xl border bg-elevated/60 transition-colors focus-within:border-primary-strong focus-within:bg-card ${
              errors.email ? "border-destructive" : "border-input"
            }`}
          >
            <input
              id={emailId}
              type="email"
              autoComplete="email"
              required
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? emailErrorId : undefined}
              placeholder="contact@exemple.cm"
              className="block min-h-12 w-full rounded-2xl bg-transparent px-4 py-3 text-base text-foreground placeholder:text-muted-foreground"
              {...register("email")}
            />
          </div>
          {errors.email && (
            <p
              id={emailErrorId}
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.email.message}
            </p>
          )}
        </div>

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

          <div
            className={`relative flex items-center rounded-2xl border bg-elevated/60 transition-colors focus-within:border-primary-strong focus-within:bg-card ${
              errors.password ? "border-destructive" : "border-input"
            }`}
          >
            <input
              id={passwordId}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={passwordDescribedBy}
              className="block min-h-12 w-full rounded-2xl bg-transparent py-3 pr-12 pl-4 text-base text-foreground"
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
              className="absolute right-1.5 inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Eye className="h-5 w-5" aria-hidden="true" />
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
          className="min-h-12 w-full rounded-2xl text-base"
        >
          Créer mon compte
        </Button>
      </form>
    </AuthSplitShell>
  );
}
