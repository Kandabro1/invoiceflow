import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ApiError,
  apiFetch,
  getAccessToken,
  refreshAccessToken,
} from "./client";
import type {
  Invoice,
  InvoiceStatus,
  LineInput,
  PaginatedResponse,
  PaymentStatus,
} from "./types";

export interface InvoicesQueryParams {
  status?: InvoiceStatus;
  paymentStatus?: PaymentStatus;
  overdue?: boolean;
  clientId?: number;
  page?: number;
  limit?: number;
}

export interface CreateInvoiceInput {
  clientId: number;
  issueDate?: string;
  dueDate: string;
  notes?: string | null;
  lines?: LineInput[];
}

export interface UpdateInvoiceInput {
  clientId?: number;
  issueDate?: string;
  dueDate?: string;
  notes?: string | null;
  lines?: LineInput[];
}

export interface SendInvoiceResponse {
  invoice: Invoice;
  warning: "EMAIL_FAILED" | null;
}

export const INVOICES_QUERY_KEYS = {
  all: ["invoices"] as const,
  list: (params: InvoicesQueryParams) =>
    ["invoices", "list", params] as const,
  detail: (id: number) => ["invoices", "detail", id] as const,
};

function buildInvoicesQueryString(params: InvoicesQueryParams): string {
  const search = new URLSearchParams();
  if (params.status) {
    search.set("status", params.status);
  }
  if (params.paymentStatus) {
    search.set("paymentStatus", params.paymentStatus);
  }
  if (params.overdue === true) {
    search.set("overdue", "true");
  }
  if (params.clientId) {
    search.set("clientId", String(params.clientId));
  }
  search.set("page", String(params.page ?? 1));
  search.set("limit", String(params.limit ?? 20));
  return search.toString();
}

export function listInvoicesApi(
  params: InvoicesQueryParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Invoice>> {
  const qs = buildInvoicesQueryString(params);
  return apiFetch<PaginatedResponse<Invoice>>(`/invoices?${qs}`, { signal });
}

export function getInvoiceApi(
  id: number,
  signal?: AbortSignal,
): Promise<Invoice> {
  return apiFetch<Invoice>(`/invoices/${id}`, { signal });
}

export function createInvoiceApi(input: CreateInvoiceInput): Promise<Invoice> {
  return apiFetch<Invoice>("/invoices", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateInvoiceApi(
  id: number,
  input: UpdateInvoiceInput,
): Promise<Invoice> {
  return apiFetch<Invoice>(`/invoices/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteInvoiceApi(id: number): Promise<void> {
  return apiFetch<void>(`/invoices/${id}`, {
    method: "DELETE",
  });
}

export function sendInvoiceApi(id: number): Promise<SendInvoiceResponse> {
  return apiFetch<SendInvoiceResponse>(`/invoices/${id}/send`, {
    method: "POST",
  });
}

export async function downloadInvoicePdfApi(
  id: number,
): Promise<{ blob: Blob; filename: string }> {
  const url = `/api/invoices/${id}/pdf`;

  const doFetch = (token: string | null): Promise<Response> => {
    const headers = new Headers();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return fetch(url, { credentials: "same-origin", headers });
  };

  let response = await doFetch(getAccessToken());
  if (response.status === 401) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      response = await doFetch(nextToken);
    }
  }

  if (!response.ok) {
    let message =
      "Le téléchargement du PDF est indisponible pour le moment.";
    let code = "PDF_UNAVAILABLE";
    try {
      const raw: unknown = await response.json();
      if (
        typeof raw === "object" &&
        raw !== null &&
        "message" in raw &&
        typeof raw.message === "string"
      ) {
        message = raw.message;
      }
      if (
        typeof raw === "object" &&
        raw !== null &&
        "code" in raw &&
        typeof raw.code === "string"
      ) {
        code = raw.code;
      }
    } catch {
      // Réponse non JSON (ex. 501/502)
    }
    throw new ApiError({
      statusCode: response.status,
      code,
      message,
    });
  }

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const fileMatch = /filename="?([^"]+)"?/i.exec(disposition);
  const filename = fileMatch ? fileMatch[1] : `facture-${id}.pdf`;
  const blob = await response.blob();
  return { blob, filename };
}

export function useInvoicesQuery(params: InvoicesQueryParams) {
  return useQuery({
    queryKey: INVOICES_QUERY_KEYS.list(params),
    queryFn: ({ signal }) => listInvoicesApi(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useInvoiceQuery(id: number | undefined) {
  return useQuery({
    queryKey: INVOICES_QUERY_KEYS.detail(id ?? 0),
    queryFn: ({ signal }) => getInvoiceApi(id ?? 0, signal),
    enabled: typeof id === "number" && id > 0,
  });
}

export function useCreateInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createInvoiceApi,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEYS.all });
      queryClient.setQueryData(INVOICES_QUERY_KEYS.detail(created.id), created);
    },
  });
}

export function useUpdateInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateInvoiceInput }) =>
      updateInvoiceApi(id, input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEYS.all });
      queryClient.setQueryData(INVOICES_QUERY_KEYS.detail(updated.id), updated);
    },
  });
}

export function useDeleteInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteInvoiceApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEYS.all });
    },
  });
}

export function useSendInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendInvoiceApi,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEYS.all });
      queryClient.setQueryData(
        INVOICES_QUERY_KEYS.detail(result.invoice.id),
        result.invoice,
      );
    },
  });
}