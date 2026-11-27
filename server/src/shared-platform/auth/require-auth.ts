import type { RequestHandler, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import type { AuthTokenService } from "./tokens.js";

const AUTH_USER_ID = "authUserId";

export function requireAccessToken(
  tokens: AuthTokenService,
): RequestHandler {
  return async (request, response, next) => {
    const header = request.get("authorization");
    const match = header?.match(/^Bearer\s+(.+)$/i);

    if (!match) {
      next(
        new ApiError(
          401,
          "UNAUTHENTICATED",
          "Sign in to access this resource.",
        ),
      );
      return;
    }

    try {
      const userId = await tokens.verifyAccessToken(match[1]);
      response.locals[AUTH_USER_ID] = userId;
      next();
    } catch {
      next(
        new ApiError(
          401,
          "UNAUTHENTICATED",
          "Sign in to access this resource.",
        ),
      );
    }
  };
}

export function getAuthenticatedUserId(response: Response): string {
  const userId = response.locals[AUTH_USER_ID];

  if (typeof userId !== "string" || !userId) {
    throw new ApiError(
      401,
      "UNAUTHENTICATED",
      "Sign in to access this resource.",
    );
  }

  return userId;
}
