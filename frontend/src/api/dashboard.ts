import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";
import type { Dashboard } from "./types";

export const DASHBOARD_QUERY_KEYS = {
  all: ["dashboard"] as const,
};

export function getDashboardApi(signal?: AbortSignal): Promise<Dashboard> {
  return apiFetch<Dashboard>("/dashboard", { signal });
}

export function useDashboardQuery() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.all,
    queryFn: ({ signal }) => getDashboardApi(signal),
  });
}