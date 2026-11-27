import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  LoginRequest,
  MeProfile,
  RegisterRequest,
} from "@foxglove/shared";

import {
  createSharedAuthClient,
  SharedApiError,
  type SharedAuthClient,
} from "@/shared-platform/api/shared-api-client";
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
} from "@/shared-platform/auth/auth-context";

export interface AuthProviderProps {
  baseURL: string;
  children: ReactNode;
  client?: SharedAuthClient;
}

export function AuthProvider({
  baseURL,
  children,
  client: providedClient,
}: AuthProviderProps) {
  const accessTokenRef = useRef<string | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<MeProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setToken = useCallback((token: string | null) => {
    accessTokenRef.current = token;
  }, []);

  const clearAuth = useCallback(() => {
    setToken(null);
    setUser(null);
    setStatus("anonymous");
    setError(null);
  }, [setToken]);

  const getToken = useCallback(() => accessTokenRef.current, []);

  const client = useMemo(
    () =>
      providedClient ??
      createSharedAuthClient({
        baseURL,
        getAccessToken: getToken,
        onAccessToken: setToken,
        onAuthFailure: clearAuth,
      }),
    [baseURL, clearAuth, getToken, providedClient, setToken],
  );

  const bootstrap = useCallback(async () => {
    setStatus("loading");
    setError(null);

    try {
      const session = await client.refreshSession();
      setToken(session.accessToken);
      setUser(session.user);
      setStatus("authenticated");
    } catch (cause) {
      setToken(null);
      setUser(null);

      if (
        cause instanceof SharedApiError &&
        (cause.status === 401 || cause.status === 403)
      ) {
        setStatus("anonymous");
        return;
      }

      setStatus("error");
      setError(
        cause instanceof Error
          ? cause.message
          : "Your session could not be restored.",
      );
    }
  }, [client, setToken]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const register = useCallback(
    async (input: RegisterRequest) => {
      const session = await client.register(input);
      setToken(session.accessToken);
      setUser(session.user);
      setStatus("authenticated");
      setError(null);
      return session;
    },
    [client, setToken],
  );

  const login = useCallback(
    async (input: LoginRequest) => {
      const session = await client.login(input);
      setToken(session.accessToken);
      setUser(session.user);
      setStatus("authenticated");
      setError(null);
      return session;
    },
    [client, setToken],
  );

  const logout = useCallback(async () => {
    try {
      await client.logout();
    } finally {
      clearAuth();
    }
  }, [clearAuth, client]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      error,
      client,
      register,
      login,
      logout,
      retry: () => {
        void bootstrap();
      },
    }),
    [bootstrap, client, error, login, logout, register, status, user],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}
