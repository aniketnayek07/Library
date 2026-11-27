import { createHash, randomBytes, randomUUID } from "node:crypto";

import { jwtVerify, SignJWT } from "jose";

import type { AccessTokenResult, AuthConfig } from "./types.js";

export interface RefreshTokenMaterial {
  sessionId: string;
  rawToken: string;
  hash: string;
}

export interface AuthTokenService {
  createAccessToken(
    userId: string,
    now?: Date,
  ): Promise<AccessTokenResult>;
  verifyAccessToken(token: string): Promise<string>;
  createRefreshToken(sessionId?: string): RefreshTokenMaterial;
  hashRefreshToken(rawToken: string): string;
  parseRefreshToken(rawToken: string): string;
}

function hashToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function createAuthTokenService(
  config: AuthConfig,
): AuthTokenService {
  const secret = new TextEncoder().encode(config.jwtSecret);

  async function createAccessToken(
    userId: string,
    now = new Date(),
  ): Promise<AccessTokenResult> {
    const issuedAt = Math.floor(now.getTime() / 1_000);
    const expiresAtSeconds = issuedAt + config.accessTokenTtlSeconds;
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(userId)
      .setIssuer(config.issuer)
      .setAudience(config.audience)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAtSeconds)
      .setJti(randomUUID())
      .sign(secret);

    return {
      token,
      expiresAt: new Date(expiresAtSeconds * 1_000).toISOString(),
    };
  }

  async function verifyAccessToken(token: string): Promise<string> {
    const result = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
      issuer: config.issuer,
      audience: config.audience,
      clockTolerance: 5,
    });

    if (!result.payload.sub) {
      throw new Error("Access token has no subject.");
    }

    return result.payload.sub;
  }

  function createRefreshToken(
    sessionId = `sess_${randomUUID()}`,
  ): RefreshTokenMaterial {
    if (!/^sess_[0-9a-f-]{36}$/i.test(sessionId)) {
      throw new Error("Invalid session id.");
    }

    const secretPart = randomBytes(32).toString("base64url");
    const rawToken = `${sessionId}.${secretPart}`;

    return {
      sessionId,
      rawToken,
      hash: hashToken(rawToken),
    };
  }

  function parseRefreshToken(rawToken: string): string {
    const [sessionId, secretPart, ...rest] = rawToken.split(".");

    if (
      rest.length > 0 ||
      !sessionId ||
      !secretPart ||
      !/^sess_[0-9a-f-]{36}$/i.test(sessionId)
    ) {
      throw new Error("Invalid refresh token.");
    }

    return sessionId;
  }

  return {
    createAccessToken,
    verifyAccessToken,
    createRefreshToken,
    hashRefreshToken: hashToken,
    parseRefreshToken,
  };
}
