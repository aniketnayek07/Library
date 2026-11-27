import type { Db, IndexDescription } from "mongodb";

import {
  REQUIRED_SHARED_COLLECTIONS,
  type SharedCollectionName,
} from "./collections.js";

export interface SharedIndexDefinition {
  collection: SharedCollectionName;
  index: IndexDescription & { name: string };
}

export const SHARED_INDEX_DEFINITIONS: readonly SharedIndexDefinition[] = [
  {
    collection: "books",
    index: {
      name: "idx_books_status_category_sort_order",
      key: { status: 1, category: 1, sortOrder: 1 },
    },
  },
  {
    collection: "books",
    index: {
      name: "uniq_books_category_sort_order",
      key: { category: 1, sortOrder: 1 },
      unique: true,
    },
  },
  {
    collection: "books",
    index: {
      name: "uniq_books_catalog_work_key",
      key: { catalogWorkKey: 1 },
      unique: true,
      partialFilterExpression: { catalogWorkKey: { $type: "string" } },
    },
  },
  {
    collection: "books",
    index: {
      name: "idx_books_normalized_title_author",
      key: { normalizedTitle: 1, normalizedAuthor: 1 },
    },
  },
  {
    collection: "books",
    index: {
      name: "idx_books_status_updated_at",
      key: { status: 1, updatedAt: -1 },
    },
  },
  {
    collection: "users",
    index: {
      name: "uniq_users_email_normalized",
      key: { emailNormalized: 1 },
      unique: true,
      partialFilterExpression: { emailNormalized: { $type: "string" } },
    },
  },
  {
    collection: "users",
    index: {
      name: "idx_users_role_status",
      key: { role: 1, status: 1 },
    },
  },
  {
    collection: "reading_progress",
    index: {
      name: "uniq_reading_progress_user_book",
      key: { userId: 1, bookId: 1 },
      unique: true,
    },
  },
  {
    collection: "reading_progress",
    index: {
      name: "idx_reading_progress_user_updated_at",
      key: { userId: 1, updatedAt: -1 },
    },
  },
  {
    collection: "reading_progress",
    index: {
      name: "idx_reading_progress_user_read_finished",
      key: { userId: 1, isRead: 1, finishedOn: -1 },
    },
  },
  {
    collection: "reading_progress",
    index: {
      name: "idx_reading_progress_book_read",
      key: { bookId: 1, isRead: 1 },
    },
  },
  {
    collection: "video_progress",
    index: {
      name: "uniq_video_progress_user_video",
      key: { userId: 1, videoId: 1 },
      unique: true,
    },
  },
  {
    collection: "video_progress",
    index: {
      name: "idx_video_progress_user_updated_at",
      key: { userId: 1, updatedAt: -1 },
    },
  },
  {
    collection: "contributions",
    index: {
      name: "idx_contributions_status_created_at",
      key: { status: 1, createdAt: 1 },
    },
  },
  {
    collection: "contributions",
    index: {
      name: "idx_contributions_actor_created_at",
      key: { actorId: 1, createdAt: -1 },
    },
  },
  {
    collection: "contributions",
    index: {
      name: "uniq_contributions_proposed_book_id",
      key: { proposedBookId: 1 },
      unique: true,
    },
  },
  {
    collection: "contributions",
    index: {
      name: "uniq_contributions_catalog_work_key",
      key: { "proposedBook.catalogWorkKey": 1 },
      unique: true,
      partialFilterExpression: {
        "proposedBook.catalogWorkKey": { $type: "string" },
      },
    },
  },
  {
    collection: "auth_sessions",
    index: {
      name: "uniq_auth_sessions_refresh_token_hash",
      key: { refreshTokenHash: 1 },
      unique: true,
    },
  },
  {
    collection: "auth_sessions",
    index: {
      name: "idx_auth_sessions_user_created_at",
      key: { userId: 1, createdAt: -1 },
    },
  },
  {
    collection: "auth_sessions",
    index: {
      name: "idx_auth_sessions_idle_expiry",
      key: { idleExpiresAt: 1 },
    },
  },
  {
    collection: "auth_sessions",
    index: {
      name: "idx_auth_sessions_family_revoked",
      key: { tokenFamilyId: 1, revokedAt: 1 },
    },
  },
  {
    collection: "auth_sessions",
    index: {
      name: "ttl_auth_sessions_absolute_expiry",
      key: { absoluteExpiresAt: 1 },
      expireAfterSeconds: 0,
    },
  },
  {
    collection: "audit_log",
    index: {
      name: "idx_audit_log_created_at",
      key: { createdAt: -1 },
    },
  },
  {
    collection: "audit_log",
    index: {
      name: "idx_audit_log_actor_created_at",
      key: { actorId: 1, createdAt: -1 },
    },
  },
  {
    collection: "audit_log",
    index: {
      name: "idx_audit_log_target_created_at",
      key: { targetType: 1, targetId: 1, createdAt: -1 },
    },
  },
  {
    collection: "audit_log",
    index: {
      name: "idx_audit_log_action_created_at",
      key: { action: 1, createdAt: -1 },
    },
  },
];

export async function ensureSharedCollections(
  db: Db,
): Promise<SharedCollectionName[]> {
  const existing = new Set(
    (
      await db.listCollections({}, { nameOnly: true }).toArray()
    ).map((collection) => collection.name),
  );
  const created: SharedCollectionName[] = [];

  for (const name of REQUIRED_SHARED_COLLECTIONS) {
    if (existing.has(name)) continue;

    try {
      await db.createCollection(name);
      created.push(name);
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code !== 48) throw error;
    }
  }

  return created;
}

export async function ensureSharedIndexes(db: Db): Promise<void> {
  for (const { collection, index } of SHARED_INDEX_DEFINITIONS) {
    await db.collection(collection).createIndexes([index]);
  }
}
