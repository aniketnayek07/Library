import type { MeProfile } from "@foxglove/shared";
import { AxiosError, type AxiosAdapter } from "axios";
import { describe, expect, it, vi } from "vitest";

import {
  createSharedAuthClient,
  SharedApiError,
} from "@/shared-platform/api/shared-api-client";

const PROFILE = {
  id: "usr_test",
  email: "reader@example.com",
  displayName: "Test Reader",
  emailVerified: false,
  role: "member",
  status: "active",
  createdAt: "2026-11-26T00:00:00.000Z",
  updatedAt: "2026-11-26T00:00:00.000Z",
  lastSeenAt: "2026-11-26T00:00:00.000Z",
} satisfies MeProfile;

const SESSION = {
  data: {
    accessToken: "fresh-access-token",
    expiresAt: "2026-11-26T00:15:00.000Z",
    user: PROFILE,
  },
};

function errorResponse(
  config: Parameters<AxiosAdapter>[0],
  status: number,
  body: unknown,
) {
  return new AxiosError(
    `Request failed with status code ${status}`,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    {
      data: body,
      status,
      statusText: "Error",
      headers: {},
      config,
    },
  );
}

function adapterFor({
  refreshStatus = 200,
  profileStatus = 200,
  onRequest,
}: {
  refreshStatus?: number;
  profileStatus?: number;
  onRequest?: (config: Parameters<AxiosAdapter>[0]) => void;
} = {}): AxiosAdapter {
  return async (config) => {
    onRequest?.(config);

    if (config.url?.includes("/auth/refresh")) {
      if (refreshStatus >= 400) {
        throw errorResponse(config, refreshStatus, {
          error: {
            code: "INVALID_REFRESH_TOKEN",
            message: "Your session has expired.",
          },
        });
      }

      return {
        data: SESSION,
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    }

    if (config.url?.includes("/auth/login")) {
      return {
        data: SESSION,
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    }

    if (config.url?.includes("/auth/register")) {
      return {
        data: SESSION,
        status: 201,
        statusText: "Created",
        headers: {},
        config,
      };
    }

    if (config.url?.includes("/me")) {
      if (profileStatus >= 400) {
        throw errorResponse(config, profileStatus, {
          error: {
            code: "UNAUTHENTICATED",
            message: "Sign in to access this resource.",
          },
        });
      }

      if (!config.headers.get("Authorization")) {
        throw errorResponse(config, 401, {
          error: {
            code: "UNAUTHENTICATED",
            message: "Sign in to access this resource.",
          },
        });
      }

      return {
        data: { data: PROFILE },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    }

    throw new Error(`Unexpected request ${config.url}`);
  };
}

describe("shared manual auth API client", () => {
  it("logs in and attaches the in-memory access token", async () => {
    let token: string | null = null;
    const requests: Array<{
      url?: string;
      authorization: string | null;
      credentials?: boolean;
    }> = [];
    const client = createSharedAuthClient({
      baseURL: "/api/v1",
      getAccessToken: () => token,
      onAccessToken: (next) => {
        token = next;
      },
      onAuthFailure: vi.fn(),
    });
    client.client.defaults.adapter = adapterFor({
      onRequest: (config) => {
        requests.push({
          url: config.url,
          authorization: config.headers.get("Authorization") as
            | string
            | null,
          credentials: config.withCredentials,
        });
      },
    });

    const session = await client.login({
      email: "reader@example.com",
      password: "correct horse battery",
    });

    expect(session.user).toEqual(PROFILE);
    expect(token).toBe("fresh-access-token");

    await expect(client.getMe()).resolves.toEqual(PROFILE);
    expect(requests.some((request) => request.credentials === true)).toBe(
      true,
    );
    expect(
      requests.some(
        (request) =>
          request.url === "/me" &&
          request.authorization === "Bearer fresh-access-token",
      ),
    ).toBe(true);
  });

  it("refreshes once for concurrent 401 responses and retries", async () => {
    let token: string | null = null;
    const refreshRequests: Array<Record<string, unknown>> = [];
    const client = createSharedAuthClient({
      baseURL: "/api/v1",
      getAccessToken: () => token,
      onAccessToken: (next) => {
        token = next;
      },
      onAuthFailure: vi.fn(),
    });
    client.client.defaults.adapter = adapterFor({
      onRequest: (config) => {
        if (config.url?.includes("/auth/refresh")) {
          refreshRequests.push(config as unknown as Record<string, unknown>);
        }
      },
    });

    const [first, second] = await Promise.all([
      client.getMe(),
      client.getMe(),
    ]);

    expect(first).toEqual(PROFILE);
    expect(second).toEqual(PROFILE);
    expect(refreshRequests).toHaveLength(1);
    expect(token).toBe("fresh-access-token");
  });

  it("clears local auth when refresh fails", async () => {
    let token = "expired-access-token";
    const onAuthFailure = vi.fn();
    const client = createSharedAuthClient({
      baseURL: "/api/v1",
      getAccessToken: () => token,
      onAccessToken: (next) => {
        token = next ?? "";
      },
      onAuthFailure,
    });
    client.client.defaults.adapter = adapterFor({
      refreshStatus: 401,
      profileStatus: 401,
    });

    await expect(client.getMe()).rejects.toMatchObject({
      name: "SharedApiError",
      status: 401,
    });
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
    expect(token).toBe("");
  });

  it("revokes the refresh session through the logout endpoint", async () => {
    const requests: Array<{
      url?: string;
      method?: string;
      credentials?: boolean;
      csrf: string | null;
    }> = [];
    const onAccessToken = vi.fn();
    const client = createSharedAuthClient({
      baseURL: "/api/v1",
      getAccessToken: () => "access-token",
      onAccessToken,
      onAuthFailure: vi.fn(),
    });
    client.client.defaults.adapter = async (config) => {
      requests.push({
        url: config.url,
        method: config.method,
        credentials: config.withCredentials,
        csrf: config.headers.get("X-Foxglove-CSRF") as string | null,
      });

      return {
        data: {},
        status: 204,
        statusText: "No Content",
        headers: {},
        config,
      };
    };

    await client.logout();

    expect(requests).toEqual([
      {
        url: "/auth/logout",
        method: "post",
        credentials: true,
        csrf: "1",
      },
    ]);
    expect(onAccessToken).toHaveBeenCalledWith(null);
  });

  it("maps login failures to SharedApiError", async () => {
    const client = createSharedAuthClient({
      baseURL: "/api/v1",
      getAccessToken: () => null,
      onAccessToken: vi.fn(),
      onAuthFailure: vi.fn(),
    });
    client.client.defaults.adapter = async (config) => {
      throw errorResponse(config, 401, {
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Email or password is incorrect.",
        },
      });
    };

    await expect(
      client.login({
        email: "reader@example.com",
        password: "wrong password",
      }),
    ).rejects.toBeInstanceOf(SharedApiError);
  });
});
