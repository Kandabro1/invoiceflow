import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";
import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  UpdateUserInput,
  User,
} from "./types";

export const AUTH_QUERY_KEYS = {
  me: ["users", "me"] as const,
};

export function registerApi(input: RegisterInput): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
    skipAuthRefresh: true,
  });
}

export function loginApi(input: LoginInput): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
    skipAuthRefresh: true,
  });
}

export function logoutApi(): Promise<void> {
  return apiFetch<void>("/auth/logout", {
    method: "POST",
    skipAuthRefresh: true,
  });
}

export function getMeApi(): Promise<User> {
  return apiFetch<User>("/users/me");
}

export function updateMeApi(input: UpdateUserInput): Promise<User> {
  return apiFetch<User>("/users/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function useMeQuery(enabled: boolean) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.me,
    queryFn: getMeApi,
    enabled,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateMeApi,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, updatedUser);
    },
  });
}
