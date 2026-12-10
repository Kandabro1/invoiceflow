import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  clearAccessToken,
  refreshAccessToken,
  setAccessToken,
  setUnauthorizedHandler,
} from "@/api/client";
import {
  AUTH_QUERY_KEYS,
  getMeApi,
  loginApi,
  logoutApi,
  registerApi,
} from "@/api/auth";
import type { LoginInput, RegisterInput, User } from "@/api/types";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const resetSession = useCallback((): void => {
    clearAccessToken();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(resetSession);
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [resetSession]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession(): Promise<void> {
      try {
        const token = await refreshAccessToken();
        if (!token || !active) {
          return;
        }
        const me = await getMeApi();
        if (active) {
          setUser(me);
          queryClient.setQueryData(AUTH_QUERY_KEYS.me, me);
        }
      } catch {
        if (active) {
          clearAccessToken();
          setUser(null);
        }
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, [queryClient]);

  const login = useCallback(
    async (input: LoginInput): Promise<User> => {
      const response = await loginApi(input);
      setAccessToken(response.accessToken);
      setUser(response.user);
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, response.user);
      return response.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<User> => {
      const response = await registerApi(input);
      setAccessToken(response.accessToken);
      setUser(response.user);
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, response.user);
      return response.user;
    },
    [queryClient],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutApi();
    } catch {
      // On nettoie la session locale même si le serveur est injoignable
    } finally {
      resetSession();
    }
  }, [resetSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isInitializing,
        isAuthenticated: user !== null,
        login,
        register,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
