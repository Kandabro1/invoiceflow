import { useId, type ReactNode } from "react";
import { CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";

interface AuthSplitShellProps {
  title: string;
  subtitle: string;
  asideTitle: string;
  asideDescription: string;
  illustrationPosition?: "left" | "right";
  children: ReactNode;
  footer: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: FileCheck2,
    title: "Conformité locale",
    text: "Mentions NIU / RCCM, numérotation FAC-AAAA-MM-NNN et TVA par ligne.",
  },
  {
    icon: CheckCircle2,
    title: "Paiements & PDF",
    text: "Règlements partiels en XAF et export PDF prêt à envoyer.",
  },
  {
    icon: ShieldCheck,
    title: "Environnement de démo",
    text: "Utilisez uniquement des données fictives pour vos tests.",
  },
] as const;

export function AuthSplitShell({
  title,
  subtitle,
  asideTitle,
  asideDescription,
  illustrationPosition = "right",
  children,
  footer,
}: AuthSplitShellProps) {
  const patternId = useId();
  const isIllustrationLeft = illustrationPosition === "left";

  return (
    <section className="mx-auto max-w-5xl py-4 sm:py-8">
      <div className="grid gap-6 overflow-hidden rounded-3xl border border-border bg-card p-3 shadow-md sm:p-4 lg:grid-cols-12 lg:gap-8">
        {/* Colonne formulaire */}
        <div
          className={`order-1 flex flex-col justify-center p-4 sm:p-8 lg:col-span-6 ${
            isIllustrationLeft ? "lg:order-2" : "lg:order-1"
          }`}
        >
          <div className="mx-auto w-full max-w-md">
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              {subtitle}
            </p>

            <div className="mt-7">{children}</div>

            <div className="mt-7 border-t border-border pt-5 text-center text-sm text-muted-foreground">
              {footer}
            </div>
          </div>
        </div>

        {/* Colonne illustration */}
        <aside
          aria-label="Présentation d'InvoiceFlow"
          className={`relative order-2 flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-elevated p-6 sm:p-8 lg:col-span-6 ${
            isIllustrationLeft ? "lg:order-1" : "lg:order-2"
          }`}
        >
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
          >
            <defs>
              <pattern
                id={patternId}
                width="40"
                height="40"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.75"
                  className="text-border"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </svg>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-accent/25 blur-3xl"
          />

          <div className="relative space-y-4">
            <span className="inline-flex items-center rounded-full border border-border bg-card/80 px-3 py-1 text-xs font-semibold text-primary-strong backdrop-blur-sm">
              InvoiceFlow
            </span>
            <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
              {asideTitle}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {asideDescription}
            </p>
          </div>

          <ul className="relative mt-8 space-y-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-elevated text-primary-strong">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm">
                    <p className="font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {item.text}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </section>
  );
}
