import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "./client";
import type { Client, ClientType, PaginatedResponse } from "./types";

export interface ClientsQueryParams {
  q?: string;
  archived?: boolean;
  page?: number;
  limit?: number;
}

export interface ClientInput {
  type: ClientType;
  name: string;
  email: string | null;
  niu: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
}

export const CLIENTS_QUERY_KEYS = {
  all: ["clients"] as const,
  list: (params: ClientsQueryParams) => ["clients", "list", params] as const,
  detail: (id: number) => ["clients", "detail", id] as const,
};

function buildClientsQueryString(params: ClientsQueryParams): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim().length > 0) {
    search.set("q", params.q.trim());
  }
  search.set("archived", String(params.archived ?? false));
  search.set("page", String(params.page ?? 1));
  search.set("limit", String(params.limit ?? 20));
  return search.toString();
}

export function listClientsApi(
  params: ClientsQueryParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Client>> {
  const qs = buildClientsQueryString(params);
  return apiFetch<PaginatedResponse<Client>>(`/clients?${qs}`, { signal });
}

export function getClientApi(
  id: number,
  signal?: AbortSignal,
): Promise<Client> {
  return apiFetch<Client>(`/clients/${id}`, { signal });
}

export function createClientApi(input: ClientInput): Promise<Client> {
  return apiFetch<Client>("/clients", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateClientApi(
  id: number,
  input: Partial<ClientInput>,
): Promise<Client> {
  return apiFetch<Client>(`/clients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function archiveClientApi(id: number): Promise<Client> {
  return apiFetch<Client>(`/clients/${id}/archive`, {
    method: "POST",
  });
}

export function unarchiveClientApi(id: number): Promise<Client> {
  return apiFetch<Client>(`/clients/${id}/unarchive`, {
    method: "POST",
  });
}

export function useClientsQuery(params: ClientsQueryParams) {
  return useQuery({
    queryKey: CLIENTS_QUERY_KEYS.list(params),
    queryFn: ({ signal }) => listClientsApi(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCreateClientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createClientApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEYS.all });
    },
  });
}

export function useUpdateClientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<ClientInput> }) =>
      updateClientApi(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEYS.all });
    },
  });
}

export function useArchiveClientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: archiveClientApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEYS.all });
    },
  });
}

export function useUnarchiveClientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unarchiveClientApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CLIENTS_QUERY_KEYS.all });
    },
  });
}