import { createContext, useContext } from "react";
import type {
  LoginRequest,
  MeProfile,
  RegisterRequest,
} from "@foxglove/shared";

import type {
  AuthSessionData,
  SharedAuthClient,
} from "@/shared-platform/api/shared-api-client";

export type AuthStatus = "loading" | "authenticated" | "anonymous" | "error";

export interface AuthContextValue {
  status: AuthStatus;
  user: MeProfile | null;
  error: string | null;
  client: SharedAuthClient;
  register: (input: RegisterRequest) => Promise<AuthSessionData>;
  login: (input: LoginRequest) => Promise<AuthSessionData>;
  logout: () => Promise<void>;
  retry: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
