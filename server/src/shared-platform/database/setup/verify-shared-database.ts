import { isDeepStrictEqual } from "node:util";

import type { SharedDatabaseSetupStatus } from "@foxglove/shared";
import type { Db } from "mongodb";

import {
  buildSharedCollections,
  pingSharedDatabase,
  REQUIRED_SHARED_COLLECTIONS,
  SHARED_COLLECTION_NAMES,
  type SharedPlatformDatabase,
} from "../collections.js";
import {
  SHARED_SETUP_MARKER_ID,
  type SystemMetaDocument,
} from "../documents.js";
import { SHARED_INDEX_DEFINITIONS } from "../indexes.js";

export class SharedDatabaseVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SharedDatabaseVerificationError";
  }
}

function setupInstruction() {
  return "Run npm run setup:shared -- --confirm-shared-db before starting the shared platform.";
}

export async function verifySharedIndexes(db: Db): Promise<void> {
  const problems: string[] = [];

  for (const { collection, index } of SHARED_INDEX_DEFINITIONS) {
    const indexes = await db.collection(collection).indexes();
    const found = indexes.find((candidate) => candidate.name === index.name);

    if (!found) {
      problems.push(`${collection}: missing index ${index.name}`);
      continue;
    }

    if (!isDeepStrictEqual(found.key, index.key)) {
      problems.push(`${collection}: index ${index.name} has a different key`);
    }

    if (Boolean(found.unique) !== Boolean(index.unique)) {
      problems.push(
        `${collection}: index ${index.name} has a different uniqueness setting`,
      );
    }

    if (
      !isDeepStrictEqual(
        found.partialFilterExpression ?? null,
        index.partialFilterExpression ?? null,
      )
    ) {
      problems.push(
        `${collection}: index ${index.name} has a different partial filter`,
      );
    }

    if (
      (found.expireAfterSeconds ?? null) !==
      (index.expireAfterSeconds ?? null)
    ) {
      problems.push(
        `${collection}: index ${index.name} has a different expiry setting`,
      );
    }
  }

  if (problems.length > 0) {
    throw new SharedDatabaseVerificationError(
      `Shared-platform indexes are incomplete or incompatible:\n- ${problems.join(
        "\n- ",
      )}\n${setupInstruction()}`,
    );
  }
}

export async function readSharedSetupMarker(
  db: Db,
): Promise<SystemMetaDocument | null> {
  return db
    .collection<SystemMetaDocument>(SHARED_COLLECTION_NAMES.systemMeta)
    .findOne({ _id: SHARED_SETUP_MARKER_ID });
}

export async function readSharedDatabaseCounts(db: Db) {
  const collections = buildSharedCollections(db);

  const [
    books,
    users,
    readingProgress,
    videoProgress,
    contributions,
    auditLog,
    authSessions,
    systemMeta,
  ] = await Promise.all([
    collections.books.countDocuments(),
    collections.users.countDocuments(),
    collections.readingProgress.countDocuments(),
    collections.videoProgress.countDocuments(),
    collections.contributions.countDocuments(),
    collections.auditLog.countDocuments(),
    collections.authSessions.countDocuments(),
    collections.systemMeta.countDocuments(),
  ]);

  return {
    books,
    users,
    readingProgress,
    videoProgress,
    contributions,
    auditLog,
    authSessions,
    systemMeta,
  };
}

export async function verifySharedDatabase(
  database: Pick<SharedPlatformDatabase, "db" | "databaseName">,
): Promise<SharedDatabaseSetupStatus> {
  await pingSharedDatabase(database);

  const existing = new Set(
    (
      await database.db
        .listCollections({}, { nameOnly: true })
        .toArray()
    ).map((collection) => collection.name),
  );
  const missing = REQUIRED_SHARED_COLLECTIONS.filter(
    (name) => !existing.has(name),
  );

  if (missing.length > 0) {
    throw new SharedDatabaseVerificationError(
      `Shared-platform collections are missing: ${missing.join(
        ", ",
      )}. ${setupInstruction()}`,
    );
  }

  const marker = await readSharedSetupMarker(database.db);

  if (!marker) {
    throw new SharedDatabaseVerificationError(
      `Shared-platform setup marker is missing. ${setupInstruction()}`,
    );
  }

  await verifySharedIndexes(database.db);

  const counts = await readSharedDatabaseCounts(database.db);

  return {
    databaseName: database.databaseName,
    setupComplete: true,
    schemaVersion: marker.schemaVersion,
    indexesVerified: true,
    collections: [...REQUIRED_SHARED_COLLECTIONS],
    counts,
  };
}
