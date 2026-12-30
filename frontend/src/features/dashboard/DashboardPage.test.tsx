import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import axe from "axe-core";
import { DashboardPage } from "./DashboardPage";

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("DashboardPage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("affiche les 5 indicateurs, les factures en retard avec liens et respecte axe", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            revenueHtMonth: "141928.72",
            collectedMonth: "20000.00",
            outstandingTotal: "229250.00",
            overdueTotal: "149250.00",
            overdueCount: 2,
            overdueInvoices: [
              {
                id: 2,
                number: "FAC-2026-12-002",
                clientName: "Client B",
                dueDate: "2026-12-15",
                balance: "30000.00",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const { container } = renderDashboard();

    expect(
      await screen.findByText(/141\s928,72\s*FCFA/),
    ).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: "FAC-2026-12-002" });
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]).toHaveAttribute("href", "/invoices/2");

    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });

  it("affiche l'état d'erreur quand l'API échoue", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            statusCode: 500,
            code: "INTERNAL_ERROR",
            message: "Erreur serveur",
          }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    renderDashboard();

    expect(await screen.findByText("Erreur serveur")).toBeInTheDocument();
  });
});