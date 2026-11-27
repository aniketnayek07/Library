import type { SharedBookMetadata } from "@foxglove/shared";
import type { ObjectId } from "mongodb";

export interface BookDocument {
  _id: string;
  title: string;
  author: string;
  category: "fiction" | "nonfiction";
  cover: string;
  coverTint: string;
  blurb: string;
  catalogWorkKey: string | null;
  publishedYear: number | null;
  totalPages: number;

  // Derived internal fields used for duplicate detection. They are never
  // included in public book projections.
  normalizedTitle: string;
  normalizedAuthor: string;

  status: "published" | "removed";
  source: "contribution" | "admin";
  contributionId: string;
  createdBy: string;

  sortOrder: number;
  version: number;

  createdAt: string;
  updatedAt: string;
  removedAt: string | null;
  removedBy: string | null;
}

export interface UserDocument {
  _id: string;
  email: string;
  emailNormalized: string;
  displayName: string;
  passwordHash: string;
  emailVerified: boolean;

  role: "member" | "moderator" | "admin";
  status: "active" | "suspended" | "deleted";

  createdAt: string;
  updatedAt: string;
  lastSeenAt: string | null;
  deletedAt: string | null;
}

export interface RotatedRefreshToken {
  hash: string;
  rotatedAt: Date;
}

export interface AuthSessionDocument {
  _id: string;
  userId: string;
  tokenFamilyId: string;
  refreshTokenHash: string;
  previousRefreshTokenHashes: RotatedRefreshToken[];
  createdAt: Date;
  lastUsedAt: Date;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
  revokedAt: Date | null;
  revokedReason: "logout" | "replay" | "expired" | "replaced" | null;
  userAgentHash: string | null;
  ipHash: string | null;
}

export interface ReadingProgressDocument {
  _id: ObjectId;
  userId: string;
  bookId: string;
  currentPage: number;
  isRead: boolean;
  finishedOn: string | null;
  startedOn: string | null;
  totalPagesAtUpdate: number;
  updatedAt: string;
}

export interface VideoProgressDocument {
  _id: ObjectId;
  userId: string;
  videoId: "welcome";
  playbackTime: number;
  updatedAt: string | null;
}

export interface ContributionDocument {
  _id: ObjectId;
  proposedBookId: string;

  status: "pending" | "approved" | "rejected" | "withdrawn";
  actorId: string;

  proposedBook: SharedBookMetadata;

  note: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  publishedBookId: string | null;

  createdAt: string;
  updatedAt: string;
}

export interface AuditLogDocument {
  _id: ObjectId;
  actorId: string | null;
  actorType: "user" | "admin" | "system";
  action: string;
  targetType: "book" | "user" | "contribution" | "progress" | "auth";
  targetId: string;
  requestId: string;
  ipHash: string | null;
  userAgentHash: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface SystemMetaDocument {
  _id: string;
  schemaVersion: number;
  setupCompletedAt: string;
  catalogueInitializedEmpty: boolean;
  initialBookCount: number;
  updatedAt: string;
}

export type NewUserDocument = UserDocument;
export type NewAuthSessionDocument = Omit<AuthSessionDocument, "_id">;
export type NewReadingProgressDocument = Omit<
  ReadingProgressDocument,
  "_id"
>;
export type NewVideoProgressDocument = Omit<VideoProgressDocument, "_id">;
export type NewContributionDocument = Omit<ContributionDocument, "_id">;
export type NewAuditLogDocument = Omit<AuditLogDocument, "_id">;
export type NewSystemMetaDocument = Omit<SystemMetaDocument, "_id">;

export const SHARED_SETUP_MARKER_ID = "setup" as const;
export const SHARED_SCHEMA_VERSION = 1 as const;
