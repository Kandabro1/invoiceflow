import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axe from "axe-core";
import { InvoiceFormPage } from "./InvoiceFormPage";

function mockApiForInvoiceForm(): void {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url.startsWith("/api/clients")) {
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 1,
              type: "ENTREPRISE",
              name: "Entreprise Demo SARL",
              email: "contact@demo.cm",
              niu: "M012345678901A",
              address: "Rue Joss",
              city: "Douala",
              country: "Cameroun",
              phone: "+237600000000",
              isArchived: false,
            },
          ],
          total: 1,
          page: 1,
          limit: 100,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    if (url.startsWith("/api/tax-rates")) {
      return new Response(
        JSON.stringify([
          { id: 1, code: "NORMAL", rate: "19.25", isExempt: false },
          { id: 2, code: "EXONERE", rate: "0.00", isExempt: true },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({}), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  });

  vi.stubGlobal("fetch", fetchMock);
}

function renderNewInvoiceForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/invoices/new"]}>
        <Routes>
          <Route path="/invoices/new" element={<InvoiceFormPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("InvoiceFormPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("calcule l'aperçu des valeurs de référence (119250.00 et 11924.99) et respecte axe", async () => {
    mockApiForInvoiceForm();
    const user = userEvent.setup();
    const { container } = renderNewInvoiceForm();

    const descriptionInput = await screen.findByLabelText(/Description/i);
    const qtyInput = screen.getByLabelText(/Quantité/i);
    const priceInput = screen.getByLabelText(/Prix unit\. HT/i);

    await user.type(descriptionInput, "Prestation conseil");
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");
    await user.clear(priceInput);
    await user.type(priceInput, "50000.00");

    expect(screen.getByText("Aperçu")).toBeInTheDocument();
    expect(screen.getAllByText(/119\s250\s*XAF/).length).toBeGreaterThan(0);

    await user.clear(qtyInput);
    await user.type(qtyInput, "3");
    await user.clear(priceInput);
    await user.type(priceInput, "3333.33");

    expect(screen.getAllByText(/11\s924,99\s*XAF/).length).toBeGreaterThan(0);

    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });
});