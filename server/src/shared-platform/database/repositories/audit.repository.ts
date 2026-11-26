import { auditTargetTypeSchema } from "@foxglove/shared";
import { ObjectId, type Collection } from "mongodb";

import type {
  AuditLogDocument,
  NewAuditLogDocument,
} from "../documents.js";
import { assertPlatformUserId } from "../identifiers.js";

const AUDIT_PROJECTION = {
  _id: 1,
  actorId: 1,
  actorType: 1,
  action: 1,
  targetType: 1,
  targetId: 1,
  requestId: 1,
  ipHash: 1,
  userAgentHash: 1,
  before: 1,
  after: 1,
  metadata: 1,
  createdAt: 1,
} as const;

export interface AuditRepository {
  append(event: NewAuditLogDocument): Promise<AuditLogDocument>;
  listRecent(limit?: number): Promise<AuditLogDocument[]>;
  listForTarget(
    targetType: AuditLogDocument["targetType"],
    targetId: string,
    limit?: number,
  ): Promise<AuditLogDocument[]>;
  count(): Promise<number>;
}

function normalizeLimit(limit: number | undefined, fallback = 50): number {
  const value = limit ?? fallback;

  if (!Number.isInteger(value) || value < 1 || value > 100) {
    throw new Error("limit must be an integer between 1 and 100.");
  }

  return value;
}

export function createAuditRepository(
  collection: Collection<AuditLogDocument>,
): AuditRepository {
  async function append(
    event: NewAuditLogDocument,
  ): Promise<AuditLogDocument> {
    if (event.actorId !== null) {
      assertPlatformUserId(event.actorId);
    }

    if (!event.action.trim()) {
      throw new Error("audit action is required.");
    }

    if (!event.targetId.trim()) {
      throw new Error("audit targetId is required.");
    }

    const document: AuditLogDocument = {
      ...event,
      _id: new ObjectId(),
    };

    await collection.insertOne(document);
    return document;
  }

  async function listRecent(
    limit?: number,
  ): Promise<AuditLogDocument[]> {
    return collection
      .find({}, { projection: AUDIT_PROJECTION })
      .sort({ createdAt: -1 })
      .limit(normalizeLimit(limit))
      .toArray();
  }

  async function listForTarget(
    targetType: AuditLogDocument["targetType"],
    targetId: string,
    limit?: number,
  ): Promise<AuditLogDocument[]> {
    const parsedType = auditTargetTypeSchema.parse(targetType);

    if (!targetId.trim()) {
      throw new Error("targetId is required.");
    }

    return collection
      .find(
        { targetType: parsedType, targetId },
        { projection: AUDIT_PROJECTION },
      )
      .sort({ createdAt: -1 })
      .limit(normalizeLimit(limit))
      .toArray();
  }

  async function count(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    append,
    listRecent,
    listForTarget,
    count,
  };
}
