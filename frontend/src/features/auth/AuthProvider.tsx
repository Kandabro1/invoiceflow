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

const SESSION_HINT_KEY = "invoiceflow.session";

function hasSessionHint(): boolean {
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

function setSessionHint(): void {
  try {
    window.localStorage.setItem(SESSION_HINT_KEY, "1");
  } catch {
    // Stockage indisponible
  }
}

function clearSessionHint(): void {
  try {
    window.localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Stockage indisponible
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const resetSession = useCallback((): void => {
    clearAccessToken();
    clearSessionHint();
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
      if (!hasSessionHint()) {
        if (active) {
          setIsInitializing(false);
        }
        return;
      }

      try {
        const token = await refreshAccessToken();
        if (!token || !active) {
          if (active && !token) {
            clearSessionHint();
          }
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
          clearSessionHint();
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
      setSessionHint();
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
      setSessionHint();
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
