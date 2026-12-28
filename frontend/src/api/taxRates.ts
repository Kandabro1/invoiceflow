import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";
import type { TaxRate } from "./types";

export const TAX_RATES_QUERY_KEYS = {
  all: ["tax-rates"] as const,
};

export function listTaxRatesApi(signal?: AbortSignal): Promise<TaxRate[]> {
  return apiFetch<TaxRate[]>("/tax-rates", { signal });
}

export function useTaxRatesQuery() {
  return useQuery({
    queryKey: TAX_RATES_QUERY_KEYS.all,
    queryFn: ({ signal }) => listTaxRatesApi(signal),
    staleTime: 5 * 60 * 1000,
  });
}