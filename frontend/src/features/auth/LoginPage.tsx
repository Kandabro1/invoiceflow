import { useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "@/api/client";
import { Button } from "@/components/Button";
import { FormErrorSummary } from "@/components/FormErrorSummary";
import { FormField } from "@/components/FormField";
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
  const passwordId = useId();
  const passwordErrorId = `${passwordId}-error`;

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const fromState = location.state as { from?: { pathname?: string } } | null;
  const redirectTo = fromState?.from?.pathname ?? "/";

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
    <section className="mx-auto max-w-md py-8">
      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-foreground">Connexion</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Accédez à votre espace de facturation InvoiceFlow.
        </p>

        <form
          onSubmit={(event) => void handleSubmit(onSubmit)(event)}
          noValidate
          className="mt-6 space-y-4"
        >
          <FormErrorSummary errors={serverError ? [serverError] : []} />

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

            <div className="relative flex items-center">
              <input
                id={passwordId}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? passwordErrorId : undefined}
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
            loadingText="Connexion en cours…"
            className="w-full"
          >
            Se connecter
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Pas encore de compte ?{" "}
          <Link
            to="/register"
            className="font-medium text-primary-strong underline underline-offset-4 hover:opacity-80"
          >
            Créer un compte
          </Link>
        </p>
      </div>
    </section>
  );
}
