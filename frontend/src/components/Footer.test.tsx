import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axe from "axe-core";
import { Footer } from "./Footer";

describe("Footer", () => {
  it("rend le landmark contentinfo, la navigation Produit et l'année courante en variante publique", async () => {
    const year = String(new Date().getFullYear());
    const { container } = render(
      <MemoryRouter>
        <Footer variant="public" />
      </MemoryRouter>,
    );

    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Produit" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Accueil" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(
      screen.getByRole("link", { name: "Créer un compte" }),
    ).toHaveAttribute("href", "/register");
    expect(screen.getByText(new RegExp(year))).toBeInTheDocument();

    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });

  it("rend les liens principaux en variante application sans violation axe", async () => {
    const { container } = render(
      <MemoryRouter>
        <Footer variant="app" />
      </MemoryRouter>,
    );

    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Navigation pied de page" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Tableau de bord" }),
    ).toHaveAttribute("href", "/dashboard");

    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });
});
