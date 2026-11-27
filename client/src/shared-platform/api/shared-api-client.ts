import type {
  LoginRequest,
  MeProfile,
  RegisterRequest,
} from "@foxglove/shared";
import {
  apiErrorResponseSchema,
  authSessionResponseSchema,
  meProfileResponseSchema,
} from "@foxglove/shared";
import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

export interface AuthSessionData {
  accessToken: string;
  expiresAt: string;
  user: MeProfile;
}

export interface SharedAuthClientOptions {
  baseURL: string;
  getAccessToken: () => string | null;
  onAccessToken: (token: string | null) => void;
  onAuthFailure: () => void;
}

export interface SharedAuthClient {
  client: AxiosInstance;
  register(input: RegisterRequest): Promise<AuthSessionData>;
  login(input: LoginRequest): Promise<AuthSessionData>;
  refreshSession(): Promise<AuthSessionData>;
  logout(): Promise<void>;
  getMe(): Promise<MeProfile>;
}

export class SharedApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = "REQUEST_FAILED") {
    super(message);
    this.name = "SharedApiError";
    this.status = status;
    this.code = code;
  }
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  skipAuthRefresh?: boolean;
}

type AuthRequestConfig = AxiosRequestConfig & {
  skipAuthRefresh?: boolean;
};

function toSharedApiError(error: unknown): SharedApiError {
  if (error instanceof SharedApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      const timedOut =
        error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
      return new SharedApiError(
        timedOut
          ? "The shared library took too long to respond."
          : "The shared library server is unreachable.",
        0,
        timedOut ? "API_TIMEOUT" : "NETWORK_ERROR",
      );
    }

    const parsed = apiErrorResponseSchema.safeParse(error.response.data);
    if (parsed.success) {
      return new SharedApiError(
        parsed.data.error.message,
        error.response.status,
        parsed.data.error.code,
      );
    }

    return new SharedApiError(
      "The library could not complete that request.",
      error.response.status,
    );
  }

  return new SharedApiError(
    "The library returned an unexpected response.",
    0,
    "UNEXPECTED_RESPONSE",
  );
}

function isAuthEndpoint(url: string | undefined) {
  return Boolean(url && url.includes("/auth/"));
}

export function createSharedAuthClient({
  baseURL,
  getAccessToken,
  onAccessToken,
  onAuthFailure,
}: SharedAuthClientOptions): SharedAuthClient {
  const client = axios.create({
    baseURL,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    timeout: 10_000,
  });

  let refreshInFlight: Promise<AuthSessionData> | null = null;

  const refreshSession = async (): Promise<AuthSessionData> => {
    if (refreshInFlight) return refreshInFlight;

    const refreshConfig: AuthRequestConfig = {
      withCredentials: true,
      headers: { "X-Foxglove-CSRF": "1" },
      skipAuthRefresh: true,
    };

    refreshInFlight = client
      .post("/auth/refresh", {}, refreshConfig)
      .then((response) => {
        const data = authSessionResponseSchema.parse(response.data).data;
        onAccessToken(data.accessToken);
        return data;
      })
      .catch((error: unknown) => {
        onAccessToken(null);
        onAuthFailure();
        throw toSharedApiError(error);
      })
      .finally(() => {
        refreshInFlight = null;
      });

    return refreshInFlight;
  };

  client.interceptors.request.use((config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    }

    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      if (!axios.isAxiosError(error) || !error.config) {
        throw toSharedApiError(error);
      }

      const config = error.config as RetryableRequestConfig;
      const shouldRefresh =
        error.response?.status === 401 &&
        !config._retry &&
        !config.skipAuthRefresh &&
        !isAuthEndpoint(config.url);

      if (!shouldRefresh) {
        throw toSharedApiError(error);
      }

      config._retry = true;

      try {
        const session = await refreshSession();
        config.headers.set(
          "Authorization",
          `Bearer ${session.accessToken}`,
        );
        return client.request(config);
      } catch {
        throw toSharedApiError(error);
      }
    },
  );

  async function authenticate(
    path: "/auth/register" | "/auth/login",
    body: RegisterRequest | LoginRequest,
  ) {
    try {
      const response = await client.post(path, body, {
        withCredentials: true,
      });
      const data = authSessionResponseSchema.parse(response.data).data;
      onAccessToken(data.accessToken);
      return data;
    } catch (error) {
      throw toSharedApiError(error);
    }
  }

  async function logout() {
    try {
      const logoutConfig: AuthRequestConfig = {
        withCredentials: true,
        headers: { "X-Foxglove-CSRF": "1" },
        skipAuthRefresh: true,
      };
      await client.post("/auth/logout", {}, logoutConfig);
    } finally {
      onAccessToken(null);
    }
  }

  async function getMe(): Promise<MeProfile> {
    try {
      const response = await client.get("/me");
      return meProfileResponseSchema.parse(response.data).data;
    } catch (error) {
      throw toSharedApiError(error);
    }
  }

  return {
    client,
    register: (input) => authenticate("/auth/register", input),
    login: (input) => authenticate("/auth/login", input),
    refreshSession,
    logout,
    getMe,
  };
}
