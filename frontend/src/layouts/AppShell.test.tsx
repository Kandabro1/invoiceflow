import { afterEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import axe from "axe-core";
import { ThemeProvider } from "@/lib/theme";
import { AppShell } from "./AppShell";

function renderAppShell(initialPath = "/clients") {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppShell userName="Kanda Studio">
          <h1>Contenu principal</h1>
        </AppShell>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe("AppShell", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("n'affiche aucun footer sur les pages connectées et respecte axe", async () => {
    const { container } = renderAppShell("/clients");

    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();

    const activeLink = screen.getByRole("link", { name: "Clients" });
    expect(activeLink).toHaveAttribute("aria-current", "page");

    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });

  it("replie la barre latérale, mémorise dans localStorage et garde le nom accessible des liens", async () => {
    const user = userEvent.setup();
    renderAppShell("/invoices");

    const toggleBtn = screen.getByRole("button", {
      name: "Replier la barre latérale",
    });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");

    await user.click(toggleBtn);

    const expandBtn = screen.getByRole("button", {
      name: "Déplier la barre latérale",
    });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");
    expect(
      window.localStorage.getItem("invoiceflow-sidebar-collapsed"),
    ).toBe("true");

    // Les liens gardent leur nom accessible en mode icônes seules
    const invoicesLink = screen.getByRole("link", { name: /Factures/ });
    expect(invoicesLink).toHaveAttribute("aria-current", "page");
  });

  it("ferme le menu mobile avec Échap et rend le focus au bouton d'ouverture", async () => {
    const user = userEvent.setup();
    renderAppShell("/dashboard");

    const openBtn = screen.getByRole("button", { name: "Ouvrir le menu" });
    await user.click(openBtn);

    expect(
      screen.getByRole("dialog", { name: "Menu de navigation" }),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Menu de navigation" }),
    ).not.toBeInTheDocument();
    expect(openBtn).toHaveFocus();
  });
});