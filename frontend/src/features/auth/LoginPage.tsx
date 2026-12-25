import { useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "@/api/client";
import { Button } from "@/components/Button";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { AuthSplitShell } from "./AuthSplitShell";
import { useAuth } from "./auth-context";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "L'adresse e-mail est requise.")
    .email("Veuillez saisir une adresse e-mail valide."),
  password: z.string().min(1, "Le mot de passe est requis."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function mapLoginError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "INVALID_CREDENTIALS") {
      return "Adresse e-mail ou mot de passe incorrect.";
    }
    return error.message;
  }
  return "Impossible de vous connecter pour le moment. Vérifiez votre connexion.";
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const emailId = useId();
  const emailErrorId = `${emailId}-error`;
  const passwordId = useId();
  const passwordErrorId = `${passwordId}-error`;

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const fromState = location.state as { from?: { pathname?: string } } | null;
  const redirectTo = fromState?.from?.pathname ?? "/dashboard";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues): Promise<void> => {
    setServerError(null);
    try {
      await login(values);
      void navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(mapLoginError(error));
    }
  };

  return (
    <AuthSplitShell
      illustrationPosition="left"
      title="Connexion"
      subtitle="Accédez à votre espace de facturation InvoiceFlow."
      asideTitle="Retrouvez vos factures et règlements"
      asideDescription="Consultez vos encaissements du mois, vos devis proformas et vos factures en attente depuis un espace unifié."
      footer={
        <>
          Pas encore de compte ?{" "}
          <Link
            to="/register"
            className="font-medium text-primary-strong underline underline-offset-4 hover:opacity-80"
          >
            Créer un compte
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
          <div
            className={`relative flex items-center rounded-2xl border bg-elevated/60 transition-colors focus-within:border-primary-strong focus-within:bg-card ${
              errors.password ? "border-destructive" : "border-input"
            }`}
          >
            <input
              id={passwordId}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? passwordErrorId : undefined}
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
          loadingText="Connexion en cours…"
          className="min-h-12 w-full rounded-2xl text-base"
        >
          Se connecter
        </Button>
      </form>
    </AuthSplitShell>
  );
}
