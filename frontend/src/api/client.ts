import type { ApiErrorDetail, ApiErrorPayload, RefreshResponse } from "./types";

export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiError";
    this.statusCode = payload.statusCode;
    this.code = payload.code;
    this.details = payload.details ?? [];
  }
}

let memoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function getAccessToken(): string | null {
  return memoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function clearAccessToken(): void {
  memoryAccessToken = null;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseErrorPayload(
  raw: unknown,
  fallbackStatus: number,
): ApiErrorPayload {
  if (!isRecord(raw)) {
    return {
      statusCode: fallbackStatus,
      code: "UNKNOWN_ERROR",
      message:
        "Une erreur est survenue lors de la communication avec le serveur.",
    };
  }

  const statusCode =
    typeof raw.statusCode === "number" ? raw.statusCode : fallbackStatus;
  const code = typeof raw.code === "string" ? raw.code : "UNKNOWN_ERROR";
  const message =
    typeof raw.message === "string" && raw.message.length > 0
      ? raw.message
      : "Une erreur est survenue lors de la communication avec le serveur.";

  const details: ApiErrorDetail[] = Array.isArray(raw.details)
    ? raw.details.filter(
        (item): item is ApiErrorDetail =>
          isRecord(item) &&
          typeof item.field === "string" &&
          typeof item.message === "string",
      )
    : [];

  return { statusCode, code, message, details };
}

function isRefreshResponse(value: unknown): value is RefreshResponse {
  return isRecord(value) && typeof value.accessToken === "string";
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        clearAccessToken();
        return null;
      }

      const data: unknown = await response.json();
      if (!isRefreshResponse(data)) {
        clearAccessToken();
        return null;
      }

      setAccessToken(data.accessToken);
      return data.accessToken;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface ApiRequestOptions extends RequestInit {
  skipAuthRefresh?: boolean;
}

function normalizeUrl(path: string): string {
  if (path.startsWith("/api")) {
    return path;
  }
  return path.startsWith("/") ? `/api${path}` : `/api/${path}`;
}

async function readJsonSafe(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { skipAuthRefresh = false, headers: customHeaders, ...rest } = options;
  const url = normalizeUrl(path);

  const buildHeaders = (token: string | null): Headers => {
    const headers = new Headers(customHeaders);
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (
      rest.body !== undefined &&
      !(rest.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  };

  let response = await fetch(url, {
    ...rest,
    credentials: "same-origin",
    headers: buildHeaders(memoryAccessToken),
  });

  const isAuthEndpoint =
    url.startsWith("/api/auth/login") ||
    url.startsWith("/api/auth/register") ||
    url.startsWith("/api/auth/refresh");

  if (response.status === 401 && !skipAuthRefresh && !isAuthEndpoint) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await fetch(url, {
        ...rest,
        credentials: "same-origin",
        headers: buildHeaders(newToken),
      });
    } else if (unauthorizedHandler) {
      unauthorizedHandler();
    }
  }

  if (!response.ok) {
    const rawError = await readJsonSafe(response);
    throw new ApiError(parseErrorPayload(rawError, response.status));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json();
  return data as T;
}
