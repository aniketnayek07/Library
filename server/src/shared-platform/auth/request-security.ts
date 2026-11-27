import type { Request } from "express";

import { ApiError } from "../../utils/api-error.js";
import type { AuthConfig } from "./types.js";

export function assertTrustedOrigin(
  request: Request,
  config: AuthConfig,
) {
  const origin = request.get("origin");

  if (!origin || !config.allowedOrigins.includes(origin)) {
    throw new ApiError(
      403,
      "ORIGIN_NOT_ALLOWED",
      "This request origin is not allowed.",
    );
  }
}

export function assertCsrfHeader(request: Request) {
  if (request.get("x-foxglove-csrf") !== "1") {
    throw new ApiError(
      403,
      "CSRF_REQUIRED",
      "The authentication request is missing its CSRF protection header.",
    );
  }
}

export function assertCookieAuthRequest(
  request: Request,
  config: AuthConfig,
) {
  assertTrustedOrigin(request, config);
  assertCsrfHeader(request);
}
