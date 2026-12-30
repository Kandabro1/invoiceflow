import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axe from "axe-core";
import { InvoiceDetailPage } from "./InvoiceDetailPage";

function renderInvoiceDetail(id = "1") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/invoices/${id}`]}>
        <Routes>
          <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("InvoiceDetailPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("affiche le détail, la section paiements et respecte axe", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url === "/api/invoices/1") {
          return new Response(
            JSON.stringify({
              id: 1,
              number: "FAC-2026-12-001",
              status: "ENVOYEE",
              client: {
                id: 1,
                type: "ENTREPRISE",
                name: "Client Alpha",
                email: "alpha@example.test",
                niu: "M001",
                address: "Douala",
                city: "Douala",
                country: "Cameroun",
                phone: null,
                isArchived: false,
              },
              issuer: {
                name: "Mon Studio",
                legalForm: "EI",
                niu: "M999",
                rccm: "RC/DLA/2026/A/1",
                address: "Akwa",
                city: "Douala",
                country: "Cameroun",
                email: "studio@example.test",
                phone: null,
              },
              proformaId: null,
              currency: "XAF",
              issueDate: "2026-12-01",
              dueDate: "2026-12-31",
              sentAt: "2026-12-01T10:00:00.000Z",
              notes: null,
              totalHt: "100000.00",
              totalVat: "19250.00",
              totalTtc: "119250.00",
              lines: [
                {
                  id: 1,
                  position: 1,
                  description: "Développement web",
                  quantity: "2.000",
                  unitPriceHt: "50000.00",
                  taxRateId: 1,
                  appliedRate: "19.25",
                  totalHt: "100000.00",
                  totalVat: "19250.00",
                  totalTtc: "119250.00",
                },
              ],
              payment: {
                paidAmount: "50000.00",
                balance: "69250.00",
                status: "PARTIELLEMENT_PAYEE",
                isOverdue: false,
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }

        if (url.startsWith("/api/payments")) {
          return new Response(
            JSON.stringify({
              items: [
                {
                  id: 5,
                  clientId: 1,
                  paymentDate: "2026-12-10",
                  amount: "50000.00",
                  method: "MOBILE_MONEY",
                  allocations: [
                    {
                      invoiceId: 1,
                      invoiceNumber: "FAC-2026-12-001",
                      amount: "50000.00",
                    },
                  ],
                },
              ],
              total: 1,
              page: 1,
              limit: 100,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }

        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    const { container } = renderInvoiceDetail("1");

    expect(await screen.findByText("FAC-2026-12-001")).toBeInTheDocument();
    expect(
      await screen.findByText("Paiements et allocations"),
    ).toBeInTheDocument();
    expect(screen.getByText("Mobile Money")).toBeInTheDocument();

    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });
});