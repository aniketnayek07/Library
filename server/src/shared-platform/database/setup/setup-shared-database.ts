import type { SharedDatabaseSetupStatus } from "@foxglove/shared";

import {
  createSharedPlatformDatabase,
  REQUIRED_SHARED_COLLECTIONS,
  type SharedCollectionName,
} from "../collections.js";
import {
  SHARED_SCHEMA_VERSION,
  SHARED_SETUP_MARKER_ID,
  type NewSystemMetaDocument,
} from "../documents.js";
import { ensureSharedCollections, ensureSharedIndexes } from "../indexes.js";
import {
  assertSharedDatabaseTarget,
  isLocalMongoUri,
} from "../target.js";
import {
  readSharedDatabaseCounts,
  readSharedSetupMarker,
  SharedDatabaseVerificationError,
  verifySharedDatabase,
} from "./verify-shared-database.js";

export interface SetupSharedDatabaseOptions {
  uri: string;
  databaseName: string;
  confirmRemoteWrite: boolean;
  allowTestDatabase?: boolean;
}

export interface SharedSetupResult extends SharedDatabaseSetupStatus {
  alreadyInitialized: boolean;
  createdCollections: SharedCollectionName[];
}

interface PreSetupInspection {
  unexpectedCollections: string[];
  nonEmptyCollections: Array<{
    collection: SharedCollectionName;
    count: number;
  }>;
}

async function inspectBeforeSetup(
  discoveredCollections: string[],
  counts: Awaited<ReturnType<typeof readSharedDatabaseCounts>>,
): Promise<PreSetupInspection> {
  const required = new Set<string>(REQUIRED_SHARED_COLLECTIONS);
  const unexpectedCollections = discoveredCollections.filter(
    (name) => !name.startsWith("system.") && !required.has(name),
  );

  const allCounts: Array<[SharedCollectionName, number]> = [
    ["books", counts.books],
    ["users", counts.users],
    ["reading_progress", counts.readingProgress],
    ["video_progress", counts.videoProgress],
    ["contributions", counts.contributions],
    ["audit_log", counts.auditLog],
    ["auth_sessions", counts.authSessions],
    ["system_meta", counts.systemMeta],
  ];

  const nonEmptyCollections = allCounts
    .filter(([, count]) => count > 0)
    .map(([collection, count]) => ({ collection, count }));

  return { unexpectedCollections, nonEmptyCollections };
}

export async function setupSharedDatabase({
  uri,
  databaseName,
  confirmRemoteWrite,
  allowTestDatabase = false,
}: SetupSharedDatabaseOptions): Promise<SharedSetupResult> {
  assertSharedDatabaseTarget(databaseName, { allowTestDatabase });

  if (!isLocalMongoUri(uri) && !confirmRemoteWrite) {
    throw new Error(
      "Refusing to write to a remote shared-platform database without --confirm-shared-db.",
    );
  }

  const database = await createSharedPlatformDatabase(uri, databaseName);

  try {
    const marker = await readSharedSetupMarker(database.db);

    if (marker) {
      await ensureSharedIndexes(database.db);
      const report = await verifySharedDatabase(database);

      return {
        ...report,
        alreadyInitialized: true,
        createdCollections: [],
      };
    }

    const discovered = (
      await database.db
        .listCollections({}, { nameOnly: true })
        .toArray()
    ).map((collection) => collection.name);

    const counts = await readSharedDatabaseCounts(database.db);
    const inspection = await inspectBeforeSetup(discovered, counts);

    if (inspection.unexpectedCollections.length > 0) {
      throw new SharedDatabaseVerificationError(
        `Refusing to initialize a database with unexpected collections: ${inspection.unexpectedCollections.join(
          ", ",
        )}. No data was changed.`,
      );
    }

    if (inspection.nonEmptyCollections.length > 0) {
      const summary = inspection.nonEmptyCollections
        .map(({ collection, count }) => `${collection}=${count}`)
        .join(", ");

      throw new SharedDatabaseVerificationError(
        `Refusing to initialize a database that already contains domain records (${summary}). No data was changed.`,
      );
    }

    const createdCollections = await ensureSharedCollections(database.db);
    await ensureSharedIndexes(database.db);

    const timestamp = new Date().toISOString();
    const setupMarker: NewSystemMetaDocument = {
      schemaVersion: SHARED_SCHEMA_VERSION,
      setupCompletedAt: timestamp,
      catalogueInitializedEmpty: true,
      initialBookCount: 0,
      updatedAt: timestamp,
    };

    await database.systemMeta.updateOne(
      { _id: SHARED_SETUP_MARKER_ID },
      { $setOnInsert: setupMarker },
      { upsert: true },
    );

    const report = await verifySharedDatabase(database);

    return {
      ...report,
      alreadyInitialized: false,
      createdCollections,
    };
  } finally {
    await database.close();
  }
}
