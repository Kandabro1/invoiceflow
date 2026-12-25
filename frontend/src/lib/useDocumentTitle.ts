import { useEffect } from "react";

const APP_NAME = "InvoiceFlow";

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} — ${APP_NAME}`;
  }, [title]);
}
