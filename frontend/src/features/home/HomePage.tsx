import { useId, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  Mail,
  Play,
  Send,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";

interface AdvantageItem {
  title: string;
  description: string;
  icon: typeof FileCheck2;
}

interface StepItem {
  title: string;
  description: string;
  benefits: readonly string[];
  icon: typeof FileText;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const ADVANTAGES: readonly AdvantageItem[] = [
  {
    title: "Factures conformes NIU / RCCM / TVA",
    description:
      "Mentions légales adaptées, numérotation séquentielle FAC-AAAA-MM-NNN et calcul de la TVA par ligne.",
    icon: FileCheck2,
  },
  {
    title: "Paiements partiels et suivi",
    description:
      "Enregistrez chaque règlement par virement, espèces ou Mobile Money et suivez le solde restant.",
    icon: Wallet,
  },
  {
    title: "PDF et envoi par e-mail",
    description:
      "Générez des factures et proformas prêtes à imprimer et transmettez-les directement à vos clients.",
    icon: Mail,
  },
];

const GUARANTEES = [
  { label: "Conformité", value: "NIU & RCCM", icon: ShieldCheck },
  { label: "Devise", value: "XAF (FCFA)", icon: Wallet },
  { label: "Format", value: "PDF & E-mail", icon: FileCheck2 },
] as const;

const STEPS: readonly StepItem[] = [
  {
    icon: FileText,
    title: "1. Préparez la facture",
    description:
      "Sélectionnez votre client ou convertissez une proforma acceptée en brouillon modifiable.",
    benefits: [
      "TVA calculée ligne par ligne (19,25 % ou exonérée)",
      "Aperçu des totaux HT, TVA et TTC en XAF",
      "Modification libre tant que la facture est en brouillon",
    ],
  },
  {
    icon: Send,
    title: "2. Envoyez et verrouillez",
    description:
      "À l'envoi, la facture reçoit son numéro officiel et ses informations légales sont figées.",
    benefits: [
      "Numérotation séquentielle FAC-AAAA-MM-NNN",
      "Génération du document PDF conforme",
      "Envoi direct par e-mail à votre client",
    ],
  },
  {
    icon: Wallet,
    title: "3. Encaissez et suivez",
    description:
      "Enregistrez les paiements complets ou partiels et identifiez immédiatement les retards.",
    benefits: [
      "Virement, espèces, Mobile Money ou chèque",
      "Ventilation possible sur plusieurs factures",
      "Mise à jour automatique du solde restant",
    ],
  },
];

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "conformite",
    question: "Les factures respectent-elles les mentions légales locales ?",
    answer:
      "Oui. Votre profil entreprise stocke votre raison sociale, forme juridique, NIU, RCCM et régime de TVA. Ces informations sont figées sur chaque facture envoyée avec une numérotation séquentielle FAC-AAAA-MM-NNN.",
  },
  {
    id: "devise",
    question: "Quelles devises sont prises en charge ?",
    answer:
      "L'application gère uniquement le franc CFA (XAF), avec des calculs décimaux exacts sans perte de précision.",
  },
  {
    id: "paiements",
    question: "Comment fonctionnent les paiements partiels ?",
    answer:
      "Vous pouvez enregistrer un règlement partiel sur une facture envoyée. Son statut passe automatiquement à « Partiellement payée » puis à « Payée » dès que le solde atteint zéro.",
  },
  {
    id: "demo",
    question: "Puis-je utiliser InvoiceFlow pour ma comptabilité réelle ?",
    answer:
      "Non. InvoiceFlow est un projet de démonstration : n'utilisez que des données fictives (clients, montants et identifiants).",
  },
];

export function HomePage() {
  const { isAuthenticated, isInitializing } = useAuth();
  const gridPatternId = useId();
  const faqBaseId = useId();
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);

  if (!isInitializing && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-20 py-4 sm:py-8">
      {/* 1. Hero */}
      <section
        aria-labelledby="hero-title"
        className="relative isolate overflow-hidden rounded-2xl border border-border bg-card px-5 py-10 shadow-md sm:px-10 sm:py-14"
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-35"
        >
          <defs>
            <pattern
              id={gridPatternId}
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.75"
                className="text-border"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${gridPatternId})`} />
        </svg>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 -z-10 h-72 w-72 rounded-full bg-accent/20 blur-3xl"
        />

        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <p className="inline-flex items-center gap-2.5 text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-primary ring-4 ring-primary/20"
              />
              Facturation pour freelances et TPE
            </p>

            <h1
              id="hero-title"
              className="text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]"
            >
              Facturez simplement, en toute{" "}
              <span className="text-primary-strong">conformité.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Créez vos devis proformas et factures en XAF, suivez les paiements
              partiels et envoyez vos PDF. Conçu pour les indépendants et TPE du
              Cameroun.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/register"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
              >
                <span>Créer un compte</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#fonctionnement"
                className="inline-flex min-h-12 items-center gap-2.5 rounded-full border border-border bg-elevated px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full border border-foreground">
                  <Play
                    className="h-2.5 w-2.5 fill-current"
                    aria-hidden="true"
                  />
                </span>
                <span>Voir comment ça marche</span>
              </a>
            </div>

            <ul className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-3">
              {GUARANTEES.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label} className="flex items-center gap-3">
                    <Icon
                      className="h-5 w-5 shrink-0 text-primary-strong"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {item.label}
                      </p>
                      <p className="text-sm font-semibold text-foreground">
                        {item.value}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div aria-hidden="true" className="lg:col-span-5">
            <div className="rounded-2xl border border-border bg-elevated p-5 shadow-md">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Facture exemple
                  </p>
                  <p className="font-mono text-sm font-semibold text-foreground">
                    FAC-2026-03-001
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Payée
                </span>
              </div>

              <div className="space-y-3 py-4 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-card px-3 py-2.5">
                  <span className="font-medium text-foreground">
                    Prestation de conseil
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    100&nbsp;000 FCFA
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-card px-3 py-2.5">
                  <span className="font-medium text-foreground">
                    TVA (19,25 %)
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    19&nbsp;250 FCFA
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
                <span className="text-xs font-medium text-muted-foreground">
                  Total TTC
                </span>
                <span className="text-base font-bold tabular-nums text-primary-strong">
                  119&nbsp;250 FCFA
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Avantages */}
      <section
        id="avantages"
        aria-labelledby="advantages-title"
        className="space-y-6"
      >
        <h2
          id="advantages-title"
          className="text-xl font-semibold text-foreground sm:text-2xl"
        >
          L&apos;essentiel pour gérer votre facturation
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          {ADVANTAGES.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="rounded-xl border border-border bg-card p-6 shadow-sm"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-elevated text-primary-strong">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {item.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Fonctionnement en 3 étapes */}
      <section
        id="fonctionnement"
        aria-labelledby="steps-title"
        className="space-y-10"
      >
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <h2
            id="steps-title"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Comment ça marche
          </h2>
          <p className="text-base text-muted-foreground">
            De la rédaction du devis à l&apos;encaissement final, en trois
            étapes claires.
          </p>
        </div>

        <div className="relative mx-auto hidden max-w-4xl md:block">
          <div
            aria-hidden="true"
            className="absolute top-1/2 left-[16.6667%] h-0.5 w-[66.6667%] -translate-y-1/2 bg-border"
          />
          <div className="relative grid grid-cols-3">
            {STEPS.map((step, index) => (
              <div
                key={step.title}
                className="flex h-8 w-8 items-center justify-center justify-self-center rounded-full border border-border bg-elevated text-sm font-semibold text-primary-strong ring-4 ring-background"
              >
                {index + 1}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm transition-shadow hover:border-primary-strong/40 hover:shadow-md"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-elevated text-primary-strong">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {step.description}
                </p>
                <ul className="mt-5 space-y-2.5 text-sm">
                  {step.benefits.map((benefit) => (
                    <li
                      key={benefit}
                      className="flex items-start gap-2.5 text-muted-foreground"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-strong"
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. FAQ */}
      <section
        id="faq"
        aria-labelledby="faq-title"
        className="mx-auto max-w-3xl space-y-6"
      >
        <div className="space-y-2">
          <h2
            id="faq-title"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Questions fréquentes
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Réponses aux questions courantes sur la facturation et
            l&apos;environnement de démonstration.
          </p>
        </div>

        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            const buttonId = `${faqBaseId}-btn-${item.id}`;
            const panelId = `${faqBaseId}-panel-${item.id}`;

            return (
              <div key={item.id}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    className="flex min-h-12 w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-foreground hover:bg-elevated sm:text-base"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="border-t border-border bg-elevated/50 px-5 py-4 text-sm leading-relaxed text-muted-foreground"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. CTA final */}
      <section aria-labelledby="cta-title">
        <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-md sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div className="space-y-5">
              <span className="inline-flex items-center rounded-full border border-border bg-elevated px-3 py-1 text-xs font-semibold text-primary-strong">
                Démarrer maintenant
              </span>
              <h2
                id="cta-title"
                className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
              >
                Prêt à structurer votre facturation ?
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Créez un compte de démonstration en quelques secondes pour
                tester la création de clients, de proformas et de factures en
                XAF.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/register"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90"
                >
                  <span>Créer un compte</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-elevated px-6 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                >
                  Se connecter
                </Link>
              </div>
            </div>

            <div className="grid gap-4">
              <div className="rounded-xl border border-border bg-elevated p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-card text-primary-strong">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    Données fictives uniquement
                  </h3>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Cette instance est dédiée à la démonstration : ne saisissez
                  aucune information bancaire ou fiscale réelle.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-elevated p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-card text-primary-strong">
                    <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    Export PDF conforme
                  </h3>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Téléchargez vos factures verrouillées au format PDF avec
                  aperçu immédiat des totaux et mentions légales.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
