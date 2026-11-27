import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { BookDocument } from "../../src/shared-platform/database/documents.js";
import { SHARED_INDEX_DEFINITIONS } from "../../src/shared-platform/database/indexes.js";
import { setupSharedDatabase } from "../../src/shared-platform/database/setup/setup-shared-database.js";
import {
  readSharedDatabaseCounts,
  readSharedSetupMarker,
} from "../../src/shared-platform/database/setup/verify-shared-database.js";
import { REQUIRED_SHARED_COLLECTIONS } from "../../src/shared-platform/database/collections.js";
import {
  closeSharedTestContext,
  createSharedTestContext,
  type SharedTestContext,
} from "../helpers/shared-test-context.js";

let context: SharedTestContext;

beforeEach(async () => {
  context = await createSharedTestContext();
});

afterEach(async () => {
  await closeSharedTestContext(context);
});

function setupOptions(confirmRemoteWrite = false) {
  return {
    uri: context.uri,
    databaseName: context.databaseName,
    confirmRemoteWrite,
    allowTestDatabase: true,
  };
}

function sampleBook(overrides: Partial<BookDocument> = {}): BookDocument {
  const timestamp = new Date().toISOString();

  return {
    _id: "approved-book",
    title: "Approved Book",
    author: "A. Writer",
    category: "fiction",
    cover: "/covers/placeholder.svg",
    coverTint: "#e8e2d6",
    blurb: "A book approved for the shared catalogue.",
    catalogWorkKey: "/works/OL1W",
    publishedYear: 2020,
    totalPages: 200,
    editionKey: null,
    pageCountSource: null,
    metadataFetchedAt: null,
    normalizedTitle: "approved book",
    normalizedAuthor: "a. writer",
    status: "published",
    source: "contribution",
    contributionId: new ObjectId().toHexString(),
    createdBy: "usr_test_member",
    sortOrder: 1,
    version: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    removedAt: null,
    removedBy: null,
    ...overrides,
  };
}

describe("shared-platform setup", () => {
  it("creates an empty database with all required collections and indexes", async () => {
    const report = await setupSharedDatabase(setupOptions());

    expect(report.alreadyInitialized).toBe(false);
    expect(report.databaseName).toBe(context.databaseName);
    expect(report.setupComplete).toBe(true);
    expect(report.indexesVerified).toBe(true);
    expect(report.createdCollections.sort()).toEqual(
      [...REQUIRED_SHARED_COLLECTIONS].sort(),
    );
    expect(report.counts).toEqual({
      books: 0,
      readingProgress: 0,
      videoProgress: 0,
      contributions: 0,
      auditLog: 0,
      systemMeta: 1,
    });

    const collections = await context.db.db
      .listCollections({}, { nameOnly: true })
      .toArray();
    expect(collections.map((collection) => collection.name).sort()).toEqual(
      [...REQUIRED_SHARED_COLLECTIONS].sort(),
    );

    for (const { collection, index } of SHARED_INDEX_DEFINITIONS) {
      const indexes = await context.db.db.collection(collection).indexes();
      expect(indexes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: index.name }),
        ]),
      );
      expect(new Set(indexes.map((entry) => entry.name)).size).toBe(
        indexes.length,
      );
    }
  });

  it("creates the setup marker with no catalogue records", async () => {
    await setupSharedDatabase(setupOptions());

    const marker = await readSharedSetupMarker(context.db.db);

    expect(marker).toMatchObject({
      _id: "setup",
      schemaVersion: 1,
      catalogueInitializedEmpty: true,
      initialBookCount: 0,
    });
    expect(await context.db.books.countDocuments()).toBe(0);
  });

  it("is idempotent and preserves existing records", async () => {
    await setupSharedDatabase(setupOptions());
    await context.db.books.insertOne(sampleBook());

    const second = await setupSharedDatabase(setupOptions());

    expect(second.alreadyInitialized).toBe(true);
    expect(second.createdCollections).toEqual([]);
    expect(await context.db.books.countDocuments()).toBe(1);
    expect(await context.db.systemMeta.countDocuments()).toBe(1);

    const collections = await context.db.db
      .listCollections({}, { nameOnly: true })
      .toArray();
    expect(collections).toHaveLength(REQUIRED_SHARED_COLLECTIONS.length);

    const counts = await readSharedDatabaseCounts(context.db.db);
    expect(counts.books).toBe(1);
  });

  it("refuses unexpected pre-existing domain records", async () => {
    await context.db.books.insertOne(sampleBook());

    await expect(setupSharedDatabase(setupOptions())).rejects.toThrow(
      /already contains domain records/,
    );

    expect(await context.db.books.countDocuments()).toBe(1);
    expect(await readSharedSetupMarker(context.db.db)).toBeNull();
  });

  it("refuses an unexpected pre-existing collection", async () => {
    await context.db.db.createCollection("someone_elses_data");
    await context.db.db
      .collection("someone_elses_data")
      .insertOne({ value: 1 });

    await expect(setupSharedDatabase(setupOptions())).rejects.toThrow(
      /unexpected collections/,
    );
  });

  it("refuses a remote write without explicit confirmation", async () => {
    await expect(
      setupSharedDatabase({
        uri: "mongodb+srv://user:secret@example.mongodb.net",
        databaseName: "foxglove_shared_library",
        confirmRemoteWrite: false,
      }),
    ).rejects.toThrow(/--confirm-shared-db/);
  });

  it("refuses the legacy database before connecting", async () => {
    await expect(
      setupSharedDatabase({
        uri: "mongodb://127.0.0.1:1",
        databaseName: "foxglove_library",
        confirmRemoteWrite: false,
      }),
    ).rejects.toThrow(/legacy database/);
  });

  it("refuses an unapproved database name before connecting", async () => {
    await expect(
      setupSharedDatabase({
        uri: "mongodb://127.0.0.1:1",
        databaseName: "foxglove_random_database",
        confirmRemoteWrite: false,
      }),
    ).rejects.toThrow(/unapproved shared-platform database/);
  });
});
