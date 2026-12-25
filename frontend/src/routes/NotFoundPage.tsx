import { Link } from "react-router-dom";
import { useDocumentTitle } from "@/lib/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("404");

  return (
    <section className="mx-auto flex max-w-md flex-col items-center justify-center py-16 text-center">
      <p className="text-sm font-semibold text-primary-strong">Erreur 404</p>
      <h1 className="mt-2 text-2xl font-bold text-foreground">
        Page introuvable
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        La page que vous recherchez n&apos;existe pas ou a été déplacée.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Retour à l&apos;accueil
      </Link>
    </section>
  );
}
