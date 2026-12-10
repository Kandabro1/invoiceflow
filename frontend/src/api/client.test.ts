import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, clearAccessToken, setAccessToken } from "./client";

describe("apiFetch", () => {
  afterEach(() => {
    clearAccessToken();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rafraîchit le jeton une seule fois et rejoue les requêtes 401 concurrentes", async () => {
    setAccessToken("expired-token");

    let refreshCalls = 0;
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        const authHeader = new Headers(init?.headers).get("Authorization");

        if (url === "/api/auth/refresh") {
          refreshCalls += 1;
          return new Response(JSON.stringify({ accessToken: "fresh-token" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        if (authHeader === "Bearer expired-token") {
          return new Response(
            JSON.stringify({
              statusCode: 401,
              code: "UNAUTHORIZED",
              message: "Jeton expiré",
            }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          );
        }

        return new Response(JSON.stringify({ ok: true, url }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
    );

    vi.stubGlobal("fetch", fetchMock);

    const [res1, res2] = await Promise.all([
      apiFetch<{ ok: boolean; url: string }>("/clients"),
      apiFetch<{ ok: boolean; url: string }>("/tax-rates"),
    ]);

    expect(refreshCalls).toBe(1);
    expect(res1).toEqual({ ok: true, url: "/api/clients" });
    expect(res2).toEqual({ ok: true, url: "/api/tax-rates" });
  });

  it("normalise les erreurs métier en ApiError", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          statusCode: 422,
          code: "INVOICE_LOCKED",
          message: "Une facture envoyée ne peut plus être modifiée.",
          details: [{ field: "status", message: "Verrouillée" }],
        }),
        { status: 422, headers: { "Content-Type": "application/json" } },
      );
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(apiFetch("/invoices/1")).rejects.toMatchObject({
      name: "ApiError",
      statusCode: 422,
      code: "INVOICE_LOCKED",
      message: "Une facture envoyée ne peut plus être modifiée.",
    } satisfies Partial<ApiError>);
  });
});
