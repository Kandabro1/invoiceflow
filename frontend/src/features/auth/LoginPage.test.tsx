import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import axe from "axe-core";
import { ApiError } from "@/api/client";
import { AuthContext, type AuthContextValue } from "./auth-context";
import { LoginPage } from "./LoginPage";

function renderLogin(loginMock = vi.fn()) {
  const authValue: AuthContextValue = {
    user: null,
    isInitializing: false,
    isAuthenticated: false,
    login: loginMock,
    register: vi.fn(),
    logout: vi.fn(),
    setUser: vi.fn(),
  };

  return render(
    <MemoryRouter>
      <AuthContext.Provider value={authValue}>
        <LoginPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("LoginPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("affiche les erreurs de validation quand les champs sont vides", async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(
      await screen.findByText("L'adresse e-mail est requise."),
    ).toBeInTheDocument();
    expect(screen.getByText("Le mot de passe est requis.")).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/Adresse e-mail/i);
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput).toHaveAttribute("aria-describedby");
  });

  it("affiche un message explicite sur INVALID_CREDENTIALS", async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn().mockRejectedValue(
      new ApiError({
        statusCode: 401,
        code: "INVALID_CREDENTIALS",
        message: "Identifiants invalides",
      }),
    );

    renderLogin(loginMock);

    await user.type(
      screen.getByLabelText(/Adresse e-mail/i),
      "contact@exemple.cm",
    );
    await user.type(screen.getByLabelText(/^Mot de passe/i), "secret123");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(
      await screen.findByText("Adresse e-mail ou mot de passe incorrect."),
    ).toBeInTheDocument();
  });

  it("bascule l'affichage du mot de passe", async () => {
    const user = userEvent.setup();
    renderLogin();

    const passwordInput = screen.getByLabelText(/^Mot de passe/i);
    const toggleBtn = screen.getByRole("button", {
      name: "Afficher le mot de passe",
    });

    expect(passwordInput).toHaveAttribute("type", "password");
    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Masquer le mot de passe" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("ne présente aucune violation d'accessibilité axe", async () => {
    const { container } = renderLogin();
    const results = await axe.run(container);
    await waitFor(() => {
      expect(results.violations).toEqual([]);
    });
  });
});
