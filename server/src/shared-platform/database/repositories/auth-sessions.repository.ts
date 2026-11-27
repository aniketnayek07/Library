import type { Collection, Filter } from "mongodb";

import type { AuthSessionDocument } from "../documents.js";
import { assertPlatformUserId, assertSessionId } from "../identifiers.js";

const SESSION_PROJECTION = {
  _id: 1,
  userId: 1,
  tokenFamilyId: 1,
  refreshTokenHash: 1,
  previousRefreshTokenHashes: 1,
  createdAt: 1,
  lastUsedAt: 1,
  idleExpiresAt: 1,
  absoluteExpiresAt: 1,
  revokedAt: 1,
  revokedReason: 1,
  userAgentHash: 1,
  ipHash: 1,
} as const;

export interface RotateSessionInput {
  sessionId: string;
  currentRefreshTokenHash: string;
  nextRefreshTokenHash: string;
  now: Date;
  nextIdleExpiresAt: Date;
}

export interface AuthSessionsRepository {
  create(session: AuthSessionDocument): Promise<AuthSessionDocument>;
  findById(sessionId: string): Promise<AuthSessionDocument | null>;
  findByRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<AuthSessionDocument | null>;
  rotate(input: RotateSessionInput): Promise<AuthSessionDocument | null>;
  revoke(
    sessionId: string,
    at: Date,
    reason: AuthSessionDocument["revokedReason"],
  ): Promise<AuthSessionDocument | null>;
  revokeFamily(
    tokenFamilyId: string,
    at: Date,
    reason: AuthSessionDocument["revokedReason"],
  ): Promise<number>;
  count(): Promise<number>;
}

export function createAuthSessionsRepository(
  collection: Collection<AuthSessionDocument>,
): AuthSessionsRepository {
  async function create(
    session: AuthSessionDocument,
  ): Promise<AuthSessionDocument> {
    assertSessionId(session._id);
    assertPlatformUserId(session.userId);

    await collection.insertOne(session);
    return session;
  }

  async function findById(
    sessionId: string,
  ): Promise<AuthSessionDocument | null> {
    return collection.findOne(
      { _id: assertSessionId(sessionId) },
      { projection: SESSION_PROJECTION },
    );
  }

  async function findByRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<AuthSessionDocument | null> {
    if (!/^[a-f0-9]{64}$/i.test(refreshTokenHash)) {
      throw new Error("Invalid refresh token hash.");
    }

    return collection.findOne(
      { refreshTokenHash },
      { projection: SESSION_PROJECTION },
    );
  }

  async function rotate({
    sessionId,
    currentRefreshTokenHash,
    nextRefreshTokenHash,
    now,
    nextIdleExpiresAt,
  }: RotateSessionInput): Promise<AuthSessionDocument | null> {
    if (!/^[a-f0-9]{64}$/i.test(currentRefreshTokenHash)) {
      throw new Error("Invalid refresh token hash.");
    }

    if (!/^[a-f0-9]{64}$/i.test(nextRefreshTokenHash)) {
      throw new Error("Invalid refresh token hash.");
    }

    const filter: Filter<AuthSessionDocument> = {
      _id: assertSessionId(sessionId),
      refreshTokenHash: currentRefreshTokenHash,
      revokedAt: null,
      idleExpiresAt: { $gt: now },
      absoluteExpiresAt: { $gt: now },
    };

    return collection.findOneAndUpdate(
      filter,
      {
        $set: {
          refreshTokenHash: nextRefreshTokenHash,
          lastUsedAt: now,
          idleExpiresAt: nextIdleExpiresAt,
        },
        $push: {
          previousRefreshTokenHashes: {
            $each: [
              {
                hash: currentRefreshTokenHash,
                rotatedAt: now,
              },
            ],
            $slice: -8,
          },
        },
      },
      { returnDocument: "after", projection: SESSION_PROJECTION },
    );
  }

  async function revoke(
    sessionId: string,
    at: Date,
    reason: AuthSessionDocument["revokedReason"],
  ): Promise<AuthSessionDocument | null> {
    return collection.findOneAndUpdate(
      { _id: assertSessionId(sessionId) },
      {
        $set: {
          revokedAt: at,
          revokedReason: reason,
          lastUsedAt: at,
        },
      },
      { returnDocument: "after", projection: SESSION_PROJECTION },
    );
  }

  async function revokeFamily(
    tokenFamilyId: string,
    at: Date,
    reason: AuthSessionDocument["revokedReason"],
  ): Promise<number> {
    if (!tokenFamilyId.trim()) {
      throw new Error("tokenFamilyId is required.");
    }

    const result = await collection.updateMany(
      { tokenFamilyId, revokedAt: null },
      {
        $set: {
          revokedAt: at,
          revokedReason: reason,
          lastUsedAt: at,
        },
      },
    );

    return result.modifiedCount;
  }

  async function count(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    create,
    findById,
    findByRefreshTokenHash,
    rotate,
    revoke,
    revokeFamily,
    count,
  };
}
