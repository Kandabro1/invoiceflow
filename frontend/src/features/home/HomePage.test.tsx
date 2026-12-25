import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axe from "axe-core";
import {
  AuthContext,
  type AuthContextValue,
} from "@/features/auth/auth-context";
import { HomePage } from "./HomePage";

function renderHome(isAuthenticated = false) {
  const authValue: AuthContextValue = {
    user: isAuthenticated
      ? {
          id: 1,
          email: "demo@exemple.cm",
          companyName: "Studio Demo",
          legalForm: null,
          niu: null,
          rccm: null,
          vatRegime: null,
          defaultCurrency: "XAF",
          address: null,
          city: null,
          country: null,
          phone: null,
        }
      : null,
    isInitializing: false,
    isAuthenticated,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    setUser: vi.fn(),
  };

  return render(
    <MemoryRouter initialEntries={["/"]}>
      <AuthContext.Provider value={authValue}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/dashboard" element={<p>Tableau de bord cible</p>} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("HomePage", () => {
  it("affiche le titre principal, les liens d'action et les 3 avantages", () => {
    renderHome(false);

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();

    const registerLinks = screen.getAllByRole("link", {
      name: /Créer un compte/i,
    });
    expect(registerLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of registerLinks) {
      expect(link).toHaveAttribute("href", "/register");
    }

    expect(screen.getByRole("link", { name: /Se connecter/i })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });

  it("permet d'ouvrir une question de la FAQ au clavier ou au clic", async () => {
    const user = userEvent.setup();
    renderHome(false);

    const secondQuestion = screen.getByRole("button", {
      name: /Quelles devises sont prises en charge/i,
    });
    expect(secondQuestion).toHaveAttribute("aria-expanded", "false");

    await user.click(secondQuestion);

    expect(secondQuestion).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/uniquement le franc CFA \(XAF\)/i),
    ).toBeInTheDocument();
  });

  it("redirige un utilisateur déjà connecté vers /dashboard", () => {
    renderHome(true);
    expect(screen.getByText("Tableau de bord cible")).toBeInTheDocument();
  });

  it("ne présente aucune violation d'accessibilité axe", async () => {
    const { container } = renderHome(false);
    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });
});
