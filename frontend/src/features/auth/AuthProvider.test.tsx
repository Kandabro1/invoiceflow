import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { clearAccessToken } from "@/api/client";
import type { User } from "@/api/types";
import { AuthProvider } from "./AuthProvider";
import { useAuth } from "./auth-context";

const SESSION_KEY = "invoiceflow.session";

const DEMO_USER: User = {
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
};

function AuthProbe() {
  const { user, isInitializing, isAuthenticated, login, logout } = useAuth();

  if (isInitializing) {
    return <p>init</p>;
  }

  return (
    <div>
      <p>{isAuthenticated ? `auth:${user?.companyName}` : "anon"}</p>
      <button
        type="button"
        onClick={() =>
          void login({ email: "demo@exemple.cm", password: "secret123" })
        }
      >
        Connexion
      </button>
      <button type="button" onClick={() => void logout()}>
        Déconnexion
      </button>
    </div>
  );
}

function renderWithProvider() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("AuthProvider", () => {
  afterEach(() => {
    window.localStorage.clear();
    clearAccessToken();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("n'appelle pas /api/auth/refresh sans indicateur invoiceflow.session", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderWithProvider();

    expect(await screen.findByText("anon")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("restaure la session quand invoiceflow.session est présent", async () => {
    window.localStorage.setItem(SESSION_KEY, "1");

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/auth/refresh") {
        return new Response(JSON.stringify({ accessToken: "fresh-token" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/users/me") {
        return new Response(JSON.stringify(DEMO_USER), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithProvider();

    expect(await screen.findByText("auth:Studio Demo")).toBeInTheDocument();
  });

  it("supprime invoiceflow.session si le refresh échoue", async () => {
    window.localStorage.setItem(SESSION_KEY, "1");

    const fetchMock = vi.fn(async () => {
      return new Response(null, { status: 401 });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithProvider();

    expect(await screen.findByText("anon")).toBeInTheDocument();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("pose puis nettoie invoiceflow.session lors du login et du logout", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/auth/login") {
        return new Response(
          JSON.stringify({ accessToken: "tok", user: DEMO_USER }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/auth/logout") {
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderWithProvider();
    await screen.findByText("anon");

    await user.click(screen.getByRole("button", { name: "Connexion" }));
    await screen.findByText("auth:Studio Demo");
    expect(window.localStorage.getItem(SESSION_KEY)).toBe("1");

    await user.click(screen.getByRole("button", { name: "Déconnexion" }));
    await waitFor(() => {
      expect(screen.getByText("anon")).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
