import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import axe from "axe-core";
import { PaymentsPage } from "./PaymentsPage";

function mockPaymentsApi(options?: { fail422?: boolean }) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.startsWith("/api/payments") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, limit: 20 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.startsWith("/api/clients")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 1,
                type: "ENTREPRISE",
                name: "Client Alpha SARL",
                email: "alpha@example.test",
                niu: "M001",
                address: null,
                city: "Douala",
                country: "Cameroun",
                phone: null,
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

      if (url.startsWith("/api/invoices")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 10,
                number: "FAC-2026-11-001",
                status: "ENVOYEE",
                client: {
                  id: 1,
                  type: "ENTREPRISE",
                  name: "Client Alpha SARL",
                  email: "alpha@example.test",
                  niu: "M001",
                  address: null,
                  city: "Douala",
                  country: "Cameroun",
                  phone: null,
                  isArchived: false,
                },
                issuer: null,
                proformaId: null,
                currency: "XAF",
                issueDate: "2026-11-01",
                dueDate: "2026-11-15",
                sentAt: "2026-11-01T10:00:00.000Z",
                notes: null,
                totalHt: "25000.00",
                totalVat: "0.00",
                totalTtc: "25000.00",
                lines: [],
                payment: {
                  paidAmount: "0.00",
                  balance: "25000.00",
                  status: "NON_PAYEE",
                  isOverdue: true,
                },
              },
              {
                id: 11,
                number: "FAC-2026-12-002",
                status: "ENVOYEE",
                client: {
                  id: 1,
                  type: "ENTREPRISE",
                  name: "Client Alpha SARL",
                  email: "alpha@example.test",
                  niu: "M001",
                  address: null,
                  city: "Douala",
                  country: "Cameroun",
                  phone: null,
                  isArchived: false,
                },
                issuer: null,
                proformaId: null,
                currency: "XAF",
                issueDate: "2026-12-01",
                dueDate: "2026-12-30",
                sentAt: "2026-12-01T10:00:00.000Z",
                notes: null,
                totalHt: "40000.00",
                totalVat: "0.00",
                totalTtc: "40000.00",
                lines: [],
                payment: {
                  paidAmount: "0.00",
                  balance: "40000.00",
                  status: "NON_PAYEE",
                  isOverdue: false,
                },
              },
            ],
            total: 2,
            page: 1,
            limit: 100,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url === "/api/payments" && init?.method === "POST") {
        if (options?.fail422) {
          return new Response(
            JSON.stringify({
              statusCode: 422,
              code: "PAYMENT_ALLOCATION_INVALID",
              message: "La répartition du paiement est invalide.",
              details: [
                {
                  field: "allocations.0.amount",
                  message: "Le montant dépasse le solde (25000.00).",
                },
              ],
            }),
            { status: 422, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            payment: {
              id: 99,
              clientId: 1,
              paymentDate: "2026-12-30",
              amount: "35000.00",
              method: "MOBILE_MONEY",
              allocations: [
                {
                  invoiceId: 10,
                  invoiceNumber: "FAC-2026-11-001",
                  amount: "25000.00",
                },
                {
                  invoiceId: 11,
                  invoiceNumber: "FAC-2026-12-002",
                  amount: "10000.00",
                },
              ],
            },
            invoices: [],
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({}), { status: 404 });
    },
  );
  vi.stubGlobal("fetch", fetchMock);
}

function renderPaymentsPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PaymentsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PaymentsPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("répartit automatiquement par échéance la plus ancienne, valide localement et respecte axe", async () => {
    mockPaymentsApi();
    const user = userEvent.setup();
    const { container } = renderPaymentsPage();

    await user.click(
      await screen.findByRole("button", { name: /Nouveau paiement/i }),
    );

    const dialog = await screen.findByRole("dialog");
    const clientSelect = within(dialog).getByLabelText(/Client/i, {
      selector: "select",
    });
    await user.selectOptions(clientSelect, "1");

    const amountInput = screen.getByLabelText(/Montant du paiement/i);
    await user.type(amountInput, "35000.00");

    await screen.findByLabelText("FAC-2026-11-001");
    await user.click(
      screen.getByRole("button", { name: /Répartir automatiquement/i }),
    );

    const inv1Input = screen.getByLabelText("FAC-2026-11-001");
    const inv2Input = screen.getByLabelText("FAC-2026-12-002");
    expect(inv1Input).toHaveValue("25000.00");
    expect(inv2Input).toHaveValue("10000.00");

    // Teste l'erreur locale si la somme ne correspond plus
    await user.clear(inv2Input);
    await user.type(inv2Input, "5000.00");
    await user.click(
      screen.getByRole("button", { name: /Enregistrer le paiement/i }),
    );
    expect(
      await screen.findByText(/doit égaler le montant du paiement/i),
    ).toBeInTheDocument();

    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });

  it("affiche l'erreur 422 PAYMENT_ALLOCATION_INVALID renvoyée par le serveur", async () => {
    mockPaymentsApi({ fail422: true });
    const user = userEvent.setup();
    renderPaymentsPage();

    await user.click(
      await screen.findByRole("button", { name: /Nouveau paiement/i }),
    );
    const dialog = await screen.findByRole("dialog");
    const clientSelect = within(dialog).getByLabelText(/Client/i, {
      selector: "select",
    });
    await user.selectOptions(clientSelect, "1");
    await user.type(screen.getByLabelText(/Montant du paiement/i), "35000.00");

    await screen.findByLabelText("FAC-2026-11-001");
    await user.click(
      screen.getByRole("button", { name: /Répartir automatiquement/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /Enregistrer le paiement/i }),
    );

    expect(
      await screen.findByText(/La répartition du paiement est invalide\./i),
    ).toBeInTheDocument();
  });
});