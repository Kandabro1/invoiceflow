import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "./client";
import { INVOICES_QUERY_KEYS } from "./invoices";
import type {
  Invoice,
  LineInput,
  PaginatedResponse,
  Proforma,
  ProformaStatus,
} from "./types";

export interface ProformasQueryParams {
  status?: ProformaStatus;
  clientId?: number;
  page?: number;
  limit?: number;
}

export interface CreateProformaInput {
  clientId: number;
  issueDate?: string;
  validUntil?: string | null;
  notes?: string | null;
  lines?: LineInput[];
}

export interface UpdateProformaInput {
  clientId?: number;
  issueDate?: string;
  validUntil?: string | null;
  notes?: string | null;
  lines?: LineInput[];
}

export interface SendProformaResponse {
  proforma: Proforma;
  warning: "EMAIL_FAILED" | null;
}

export const PROFORMAS_QUERY_KEYS = {
  all: ["proformas"] as const,
  list: (params: ProformasQueryParams) =>
    ["proformas", "list", params] as const,
  detail: (id: number) => ["proformas", "detail", id] as const,
};

function buildProformasQueryString(params: ProformasQueryParams): string {
  const search = new URLSearchParams();
  if (params.status) {
    search.set("status", params.status);
  }
  if (params.clientId) {
    search.set("clientId", String(params.clientId));
  }
  search.set("page", String(params.page ?? 1));
  search.set("limit", String(params.limit ?? 20));
  return search.toString();
}

export function listProformasApi(
  params: ProformasQueryParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Proforma>> {
  const qs = buildProformasQueryString(params);
  return apiFetch<PaginatedResponse<Proforma>>(`/proformas?${qs}`, { signal });
}

export function getProformaApi(
  id: number,
  signal?: AbortSignal,
): Promise<Proforma> {
  return apiFetch<Proforma>(`/proformas/${id}`, { signal });
}

export function createProformaApi(
  input: CreateProformaInput,
): Promise<Proforma> {
  return apiFetch<Proforma>("/proformas", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateProformaApi(
  id: number,
  input: UpdateProformaInput,
): Promise<Proforma> {
  return apiFetch<Proforma>(`/proformas/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteProformaApi(id: number): Promise<void> {
  return apiFetch<void>(`/proformas/${id}`, {
    method: "DELETE",
  });
}

export function sendProformaApi(id: number): Promise<SendProformaResponse> {
  return apiFetch<SendProformaResponse>(`/proformas/${id}/send`, {
    method: "POST",
  });
}

export function acceptProformaApi(id: number): Promise<Proforma> {
  return apiFetch<Proforma>(`/proformas/${id}/accept`, {
    method: "POST",
  });
}

export function refuseProformaApi(id: number): Promise<Proforma> {
  return apiFetch<Proforma>(`/proformas/${id}/refuse`, {
    method: "POST",
  });
}

export function convertProformaApi(id: number): Promise<Invoice> {
  return apiFetch<Invoice>(`/proformas/${id}/convert`, {
    method: "POST",
  });
}

export function useProformasQuery(params: ProformasQueryParams) {
  return useQuery({
    queryKey: PROFORMAS_QUERY_KEYS.list(params),
    queryFn: ({ signal }) => listProformasApi(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useProformaQuery(id: number | undefined) {
  return useQuery({
    queryKey: PROFORMAS_QUERY_KEYS.detail(id ?? 0),
    queryFn: ({ signal }) => getProformaApi(id ?? 0, signal),
    enabled: typeof id === "number" && id > 0,
  });
}

export function useCreateProformaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createProformaApi,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.all,
      });
      queryClient.setQueryData(
        PROFORMAS_QUERY_KEYS.detail(created.id),
        created,
      );
    },
  });
}

export function useUpdateProformaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateProformaInput }) =>
      updateProformaApi(id, input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.all,
      });
      queryClient.setQueryData(
        PROFORMAS_QUERY_KEYS.detail(updated.id),
        updated,
      );
    },
  });
}

export function useDeleteProformaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProformaApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.all,
      });
    },
  });
}

export function useSendProformaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendProformaApi,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.all,
      });
      queryClient.setQueryData(
        PROFORMAS_QUERY_KEYS.detail(result.proforma.id),
        result.proforma,
      );
    },
  });
}

export function useAcceptProformaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acceptProformaApi,
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.all,
      });
      queryClient.setQueryData(
        PROFORMAS_QUERY_KEYS.detail(updated.id),
        updated,
      );
    },
  });
}

export function useRefuseProformaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refuseProformaApi,
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.all,
      });
      queryClient.setQueryData(
        PROFORMAS_QUERY_KEYS.detail(updated.id),
        updated,
      );
    },
  });
}

export function useConvertProformaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: convertProformaApi,
    onSuccess: (invoice, proformaId) => {
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.all,
      });
      void queryClient.invalidateQueries({
        queryKey: PROFORMAS_QUERY_KEYS.detail(proformaId),
      });
      void queryClient.invalidateQueries({
        queryKey: INVOICES_QUERY_KEYS.all,
      });
      queryClient.setQueryData(INVOICES_QUERY_KEYS.detail(invoice.id), invoice);
    },
  });
}