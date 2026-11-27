export type SameSite = "lax" | "strict" | "none";

export interface AuthConfig {
  jwtSecret: string;
  issuer: string;
  audience: string;
  accessTokenTtlSeconds: number;
  refreshIdleTtlSeconds: number;
  refreshAbsoluteTtlSeconds: number;
  cookieName: string;
  cookieSecure: boolean;
  cookieSameSite: SameSite;
  allowedOrigins: string[];
  refreshReuseGraceMs?: number;
}

export interface AccessTokenResult {
  token: string;
  expiresAt: string;
}

export interface AuthSessionResult {
  accessToken: string;
  expiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}
