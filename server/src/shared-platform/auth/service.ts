import { randomUUID } from "node:crypto";

import type { LoginRequest, MeProfile, RegisterRequest } from "@foxglove/shared";

import { ApiError } from "../../utils/api-error.js";
import type { AuthConfig } from "./types.js";
import type { AuthTokenService } from "./tokens.js";
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from "./password.js";
import { requireActiveAccount, toMeProfile } from "./profile.js";
import type {
  AuthSessionDocument,
  UserDocument,
} from "../database/documents.js";
import {
  isDuplicateEmailError,
  type UsersRepository,
} from "../database/repositories/users.repository.js";
import type { AuthSessionsRepository } from "../database/repositories/auth-sessions.repository.js";

export interface AuthResult {
  accessToken: string;
  expiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  user: MeProfile;
}

export interface AuthService {
  register(input: RegisterRequest): Promise<AuthResult>;
  login(input: LoginRequest): Promise<AuthResult>;
  refresh(rawRefreshToken: string): Promise<AuthResult>;
  logout(rawRefreshToken: string): Promise<void>;
  getProfile(userId: string): Promise<MeProfile>;
}

export interface CreateAuthServiceOptions {
  users: UsersRepository;
  sessions: AuthSessionsRepository;
  tokens: AuthTokenService;
  config: AuthConfig;
  now?: () => Date;
}

function invalidCredentials() {
  return new ApiError(
    401,
    "INVALID_CREDENTIALS",
    "Email or password is incorrect.",
  );
}

function invalidRefreshToken() {
  return new ApiError(
    401,
    "INVALID_REFRESH_TOKEN",
    "Your session has expired. Please sign in again.",
  );
}

function expiredRefreshToken() {
  return new ApiError(
    401,
    "REFRESH_EXPIRED",
    "Your session has expired. Please sign in again.",
  );
}

function replayDetected() {
  return new ApiError(
    401,
    "REFRESH_REPLAY_DETECTED",
    "This session has been revoked for security reasons.",
  );
}

function refreshInProgress() {
  return new ApiError(
    409,
    "REFRESH_IN_PROGRESS",
    "A session refresh is already in progress.",
  );
}

function authUnavailable() {
  return new ApiError(
    503,
    "AUTH_UNAVAILABLE",
    "Authentication is temporarily unavailable.",
  );
}

function createSessionExpiry(config: AuthConfig, now: Date) {
  const absoluteExpiresAt = new Date(
    now.getTime() + config.refreshAbsoluteTtlSeconds * 1_000,
  );
  const idleExpiresAt = new Date(
    Math.min(
      now.getTime() + config.refreshIdleTtlSeconds * 1_000,
      absoluteExpiresAt.getTime(),
    ),
  );

  return { idleExpiresAt, absoluteExpiresAt };
}

function previousTokenUsedRecently(
  session: AuthSessionDocument,
  refreshTokenHash: string,
  now: Date,
  graceMs: number,
) {
  const previous = session.previousRefreshTokenHashes.find(
    (entry) => entry.hash === refreshTokenHash,
  );

  return Boolean(
    graceMs > 0 &&
      previous &&
      now.getTime() - previous.rotatedAt.getTime() <= graceMs,
  );
}

export function createAuthService({
  users,
  sessions,
  tokens,
  config,
  now = () => new Date(),
}: CreateAuthServiceOptions): AuthService {
  const refreshReuseGraceMs = config.refreshReuseGraceMs ?? 10_000;

  async function issueSession(user: UserDocument): Promise<AuthResult> {
    const current = now();
    const refresh = tokens.createRefreshToken();
    const expiry = createSessionExpiry(config, current);
    const session: AuthSessionDocument = {
      _id: refresh.sessionId,
      userId: user._id,
      tokenFamilyId: `fam_${randomUUID()}`,
      refreshTokenHash: refresh.hash,
      previousRefreshTokenHashes: [],
      createdAt: current,
      lastUsedAt: current,
      idleExpiresAt: expiry.idleExpiresAt,
      absoluteExpiresAt: expiry.absoluteExpiresAt,
      revokedAt: null,
      revokedReason: null,
      userAgentHash: null,
      ipHash: null,
    };

    try {
      await sessions.create(session);
    } catch {
      throw authUnavailable();
    }

    const access = await tokens.createAccessToken(user._id, current);

    return {
      accessToken: access.token,
      expiresAt: access.expiresAt,
      refreshToken: refresh.rawToken,
      refreshTokenExpiresAt: expiry.absoluteExpiresAt,
      user: toMeProfile(user),
    };
  }

  async function register(input: RegisterRequest): Promise<AuthResult> {
    const timestamp = now().toISOString();
    const user: UserDocument = {
      _id: `usr_${randomUUID()}`,
      email: input.email,
      emailNormalized: input.email,
      displayName: input.displayName,
      passwordHash: await hashPassword(input.password),
      emailVerified: false,
      role: "member",
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
      lastSeenAt: timestamp,
      deletedAt: null,
    };

    try {
      await users.insert(user);
    } catch (error) {
      if (isDuplicateEmailError(error)) {
        throw new ApiError(
          409,
          "EMAIL_ALREADY_REGISTERED",
          "An account with that email already exists.",
        );
      }

      throw authUnavailable();
    }

    return issueSession(user);
  }

  async function login(input: LoginRequest): Promise<AuthResult> {
    const user = await users
      .findByEmailNormalized(input.email)
      .catch(() => {
        throw authUnavailable();
      });

    if (!user) {
      await verifyPassword(DUMMY_PASSWORD_HASH, input.password);
      throw invalidCredentials();
    }

    const valid = await verifyPassword(user.passwordHash, input.password);
    if (!valid) {
      throw invalidCredentials();
    }

    const activeUser = requireActiveAccount(user);
    const touched = await users
      .touchLastSeen(activeUser._id, now().toISOString())
      .catch(() => activeUser);

    return issueSession(touched ?? activeUser);
  }

  async function refresh(rawRefreshToken: string): Promise<AuthResult> {
    let sessionId: string;

    try {
      sessionId = tokens.parseRefreshToken(rawRefreshToken);
    } catch {
      throw invalidRefreshToken();
    }

    const session = await sessions.findById(sessionId).catch(() => {
      throw authUnavailable();
    });

    if (!session || session.revokedAt !== null) {
      throw invalidRefreshToken();
    }

    const current = now();
    if (
      current.getTime() >= session.idleExpiresAt.getTime() ||
      current.getTime() >= session.absoluteExpiresAt.getTime()
    ) {
      await sessions
        .revoke(session._id, current, "expired")
        .catch(() => undefined);
      throw expiredRefreshToken();
    }

    const currentHash = tokens.hashRefreshToken(rawRefreshToken);

    if (currentHash !== session.refreshTokenHash) {
      if (
        previousTokenUsedRecently(
          session,
          currentHash,
          current,
          refreshReuseGraceMs,
        )
      ) {
        throw refreshInProgress();
      }

      const wasPrevious = session.previousRefreshTokenHashes.some(
        (entry) => entry.hash === currentHash,
      );

      if (wasPrevious) {
        await sessions
          .revokeFamily(session.tokenFamilyId, current, "replay")
          .catch(() => undefined);
        throw replayDetected();
      }

      throw invalidRefreshToken();
    }

    const user = await users.findById(session.userId).catch(() => {
      throw authUnavailable();
    });

    if (!user) {
      await sessions
        .revoke(session._id, current, "replay")
        .catch(() => undefined);
      throw invalidRefreshToken();
    }

    const activeUser = requireActiveAccount(user);
    const nextRefresh = tokens.createRefreshToken(session._id);
    const nextIdleExpiresAt = new Date(
      Math.min(
        current.getTime() + config.refreshIdleTtlSeconds * 1_000,
        session.absoluteExpiresAt.getTime(),
      ),
    );

    const rotated = await sessions
      .rotate({
        sessionId: session._id,
        currentRefreshTokenHash: currentHash,
        nextRefreshTokenHash: nextRefresh.hash,
        now: current,
        nextIdleExpiresAt,
      })
      .catch(() => {
        throw authUnavailable();
      });

    if (!rotated) {
      const latest = await sessions.findById(session._id).catch(() => null);

      if (
        latest &&
        (previousTokenUsedRecently(
          latest,
          currentHash,
          current,
          refreshReuseGraceMs,
        ) ||
          (refreshReuseGraceMs > 0 &&
            current.getTime() - latest.lastUsedAt.getTime() <=
              refreshReuseGraceMs))
      ) {
        throw refreshInProgress();
      }

      if (latest) {
        await sessions
          .revokeFamily(latest.tokenFamilyId, current, "replay")
          .catch(() => undefined);
      }

      throw replayDetected();
    }

    const access = await tokens.createAccessToken(activeUser._id, current);
    await users
      .touchLastSeen(activeUser._id, current.toISOString())
      .catch(() => undefined);

    return {
      accessToken: access.token,
      expiresAt: access.expiresAt,
      refreshToken: nextRefresh.rawToken,
      refreshTokenExpiresAt: rotated.absoluteExpiresAt,
      user: toMeProfile(activeUser),
    };
  }

  async function logout(rawRefreshToken: string): Promise<void> {
    let sessionId: string;

    try {
      sessionId = tokens.parseRefreshToken(rawRefreshToken);
    } catch {
      return;
    }

    const session = await sessions.findById(sessionId).catch(() => null);
    if (!session) return;

    const hash = tokens.hashRefreshToken(rawRefreshToken);
    const isKnownToken =
      hash === session.refreshTokenHash ||
      session.previousRefreshTokenHashes.some((entry) => entry.hash === hash);

    if (isKnownToken) {
      await sessions
        .revoke(session._id, now(), "logout")
        .catch(() => undefined);
    }
  }

  async function getProfile(userId: string): Promise<MeProfile> {
    const user = await users.findById(userId).catch(() => {
      throw authUnavailable();
    });
    const activeUser = requireActiveAccount(user);
    const touched = await users
      .touchLastSeen(activeUser._id, now().toISOString())
      .catch(() => activeUser);

    return toMeProfile(touched ?? activeUser);
  }

  return {
    register,
    login,
    refresh,
    logout,
    getProfile,
  };
}
