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
  PaginatedResponse,
  Payment,
  PaymentMethod,
} from "./types";

export interface PaymentsQueryParams {
  clientId?: number;
  page?: number;
  limit?: number;
}

export interface CreatePaymentAllocationInput {
  invoiceId: number;
  amount: string;
}

export interface CreatePaymentInput {
  clientId: number;
  paymentDate: string;
  amount: string;
  method: PaymentMethod;
  allocations: CreatePaymentAllocationInput[];
}

export interface CreatePaymentResponse {
  payment: Payment;
  invoices: Invoice[];
}

export const PAYMENTS_QUERY_KEYS = {
  all: ["payments"] as const,
  list: (params: PaymentsQueryParams) =>
    ["payments", "list", params] as const,
  detail: (id: number) => ["payments", "detail", id] as const,
};

function buildPaymentsQueryString(params: PaymentsQueryParams): string {
  const search = new URLSearchParams();
  if (params.clientId) {
    search.set("clientId", String(params.clientId));
  }
  search.set("page", String(params.page ?? 1));
  search.set("limit", String(params.limit ?? 20));
  return search.toString();
}

export function listPaymentsApi(
  params: PaymentsQueryParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Payment>> {
  const qs = buildPaymentsQueryString(params);
  return apiFetch<PaginatedResponse<Payment>>(`/payments?${qs}`, { signal });
}

export function createPaymentApi(
  input: CreatePaymentInput,
): Promise<CreatePaymentResponse> {
  return apiFetch<CreatePaymentResponse>("/payments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function usePaymentsQuery(params: PaymentsQueryParams) {
  return useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.list(params),
    queryFn: ({ signal }) => listPaymentsApi(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCreatePaymentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createPaymentApi,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: PAYMENTS_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: INVOICES_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      for (const updatedInvoice of result.invoices) {
        queryClient.setQueryData(
          INVOICES_QUERY_KEYS.detail(updatedInvoice.id),
          updatedInvoice,
        );
      }
    },
  });
}