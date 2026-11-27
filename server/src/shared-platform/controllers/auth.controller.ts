import type { Request, Response } from "express";
import {
  loginRequestSchema,
  registerRequestSchema,
} from "@foxglove/shared";

import { ApiError } from "../../utils/api-error.js";
import {
  clearRefreshCookie,
  getRefreshCookie,
  setRefreshCookie,
} from "../auth/cookies.js";
import type { AuthService } from "../auth/service.js";
import type { AuthConfig } from "../auth/types.js";

function authResponse(result: Awaited<ReturnType<AuthService["login"]>>) {
  return {
    data: {
      accessToken: result.accessToken,
      expiresAt: result.expiresAt,
      user: result.user,
    },
  };
}

export function createAuthController(
  service: AuthService,
  config: AuthConfig,
) {
  return {
    register: async (req: Request, res: Response) => {
      const input = registerRequestSchema.parse(req.body);
      const result = await service.register(input);
      setRefreshCookie(res, config, result.refreshToken);
      res.status(201).json(authResponse(result));
    },

    login: async (req: Request, res: Response) => {
      const input = loginRequestSchema.parse(req.body);
      const result = await service.login(input);
      setRefreshCookie(res, config, result.refreshToken);
      res.json(authResponse(result));
    },

    refresh: async (req: Request, res: Response) => {
      const refreshToken = getRefreshCookie(req, config.cookieName);

      if (!refreshToken) {
        throw new ApiError(
          401,
          "INVALID_REFRESH_TOKEN",
          "Your session has expired. Please sign in again.",
        );
      }

      try {
        const result = await service.refresh(refreshToken);
        setRefreshCookie(res, config, result.refreshToken);
        res.json(authResponse(result));
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 401) {
          clearRefreshCookie(res, config);
        }
        throw error;
      }
    },

    logout: async (req: Request, res: Response) => {
      const refreshToken = getRefreshCookie(req, config.cookieName);

      if (refreshToken) {
        await service.logout(refreshToken);
      }

      clearRefreshCookie(res, config);
      res.status(204).end();
    },
  };
}
