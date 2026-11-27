import type { Request, Response } from "express";

import type { AuthConfig } from "./types.js";

const REFRESH_COOKIE_PATH = "/api/v1/auth";

export function getRefreshCookie(
  request: Request,
  cookieName: string,
): string | null {
  const header = request.headers.cookie;
  if (!header) return null;

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;

    const name = part.slice(0, separator).trim();
    if (name !== cookieName) continue;

    const value = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  return null;
}

export function setRefreshCookie(
  response: Response,
  config: AuthConfig,
  refreshToken: string,
) {
  response.cookie(config.cookieName, refreshToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: REFRESH_COOKIE_PATH,
    maxAge: config.refreshAbsoluteTtlSeconds * 1_000,
  });
}

export function clearRefreshCookie(
  response: Response,
  config: AuthConfig,
) {
  response.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: REFRESH_COOKIE_PATH,
  });
}
