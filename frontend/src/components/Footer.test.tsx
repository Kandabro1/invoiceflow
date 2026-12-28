import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axe from "axe-core";
import { Footer } from "./Footer";

describe("Footer", () => {
  it("rend le landmark contentinfo, la navigation Produit et l'année courante sur les pages publiques", async () => {
    const year = String(new Date().getFullYear());
    const { container } = render(
      <MemoryRouter>
        <Footer/>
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
});