import type { Collection, Db, MongoClient } from "mongodb";
import { MongoClient as MongoClientConstructor } from "mongodb";

import type {
  AuditLogDocument,
  AuthSessionDocument,
  BookDocument,
  ContributionDocument,
  ReadingProgressDocument,
  SystemMetaDocument,
  UserDocument,
  VideoProgressDocument,
} from "./documents.js";

export const SHARED_COLLECTION_NAMES = {
  books: "books",
  users: "users",
  readingProgress: "reading_progress",
  videoProgress: "video_progress",
  contributions: "contributions",
  auditLog: "audit_log",
  authSessions: "auth_sessions",
  systemMeta: "system_meta",
} as const;

export type SharedCollectionName =
  (typeof SHARED_COLLECTION_NAMES)[keyof typeof SHARED_COLLECTION_NAMES];

export const REQUIRED_SHARED_COLLECTIONS: readonly SharedCollectionName[] =
  Object.values(SHARED_COLLECTION_NAMES);

export interface SharedPlatformCollections {
  books: Collection<BookDocument>;
  users: Collection<UserDocument>;
  readingProgress: Collection<ReadingProgressDocument>;
  videoProgress: Collection<VideoProgressDocument>;
  contributions: Collection<ContributionDocument>;
  auditLog: Collection<AuditLogDocument>;
  authSessions: Collection<AuthSessionDocument>;
  systemMeta: Collection<SystemMetaDocument>;
}

export interface SharedPlatformDatabase extends SharedPlatformCollections {
  client: MongoClient;
  db: Db;
  databaseName: string;
  close(): Promise<void>;
}

export function buildSharedCollections(db: Db): SharedPlatformCollections {
  return {
    books: db.collection<BookDocument>(SHARED_COLLECTION_NAMES.books),
    users: db.collection<UserDocument>(SHARED_COLLECTION_NAMES.users),
    readingProgress: db.collection<ReadingProgressDocument>(
      SHARED_COLLECTION_NAMES.readingProgress,
    ),
    videoProgress: db.collection<VideoProgressDocument>(
      SHARED_COLLECTION_NAMES.videoProgress,
    ),
    contributions: db.collection<ContributionDocument>(
      SHARED_COLLECTION_NAMES.contributions,
    ),
    auditLog: db.collection<AuditLogDocument>(
      SHARED_COLLECTION_NAMES.auditLog,
    ),
    authSessions: db.collection<AuthSessionDocument>(
      SHARED_COLLECTION_NAMES.authSessions,
    ),
    systemMeta: db.collection<SystemMetaDocument>(
      SHARED_COLLECTION_NAMES.systemMeta,
    ),
  };
}

export async function createSharedPlatformDatabase(
  uri: string,
  databaseName: string,
): Promise<SharedPlatformDatabase> {
  const client = new MongoClientConstructor(uri, {
    appName: "FoxgloveSharedPlatform",
    serverSelectionTimeoutMS: 10_000,
  });

  await client.connect();
  const db = client.db(databaseName);
  const collections = buildSharedCollections(db);

  return {
    ...collections,
    client,
    db,
    databaseName,
    close: () => client.close(),
  };
}

export async function pingSharedDatabase(
  database: Pick<SharedPlatformDatabase, "db">,
): Promise<void> {
  await database.db.command({ ping: 1 });
}
