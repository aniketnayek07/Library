import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { BookDocument } from "../../src/shared-platform/database/documents.js";
import { createAuditRepository } from "../../src/shared-platform/database/repositories/audit.repository.js";
import { createBooksRepository } from "../../src/shared-platform/database/repositories/books.repository.js";
import { createContributionsRepository } from "../../src/shared-platform/database/repositories/contributions.repository.js";
import { createReadingProgressRepository } from "../../src/shared-platform/database/repositories/reading-progress.repository.js";
import { createSystemMetaRepository } from "../../src/shared-platform/database/repositories/system-meta.repository.js";
import { createUsersRepository } from "../../src/shared-platform/database/repositories/users.repository.js";
import { createVideoProgressRepository } from "../../src/shared-platform/database/repositories/video-progress.repository.js";
import {
  closeSharedTestContext,
  createInitializedSharedTestContext,
  type SharedTestContext,
} from "../helpers/shared-test-context.js";

let context: SharedTestContext;

const TIMESTAMP = "2026-11-26T00:00:00.000Z";
const DATE = "2026-11-26";

beforeEach(async () => {
  context = await createInitializedSharedTestContext();
});

afterEach(async () => {
  await closeSharedTestContext(context);
});

function sampleBook(overrides: Partial<BookDocument> = {}): BookDocument {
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
    normalizedTitle: "approved book",
    normalizedAuthor: "a. writer",
    status: "published",
    source: "contribution",
    contributionId: new ObjectId().toHexString(),
    createdBy: "usr_test_member",
    sortOrder: 1,
    version: 1,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    removedAt: null,
    removedBy: null,
    ...overrides,
  };
}

const PROPOSED_BOOK = {
  title: "Proposed Book",
  author: "P. Writer",
  category: "nonfiction" as const,
  cover: "/covers/placeholder.svg",
  coverTint: "#dce4e1",
  blurb: "A pending contribution.",
  catalogWorkKey: "/works/OL2W",
  publishedYear: 2021,
  totalPages: 300,
};

describe("shared-platform books repository", () => {
  it("returns public projections without private or progress fields", async () => {
    const repository = createBooksRepository(context.db.books);
    await repository.insertPublished(sampleBook());

    const books = await repository.findPublished();

    expect(books).toHaveLength(1);
    expect(books[0]).toMatchObject({
      id: "approved-book",
      title: "Approved Book",
      catalogWorkKey: "/works/OL1W",
    });
    expect(books[0]).not.toHaveProperty("currentPage");
    expect(books[0]).not.toHaveProperty("isRead");
    expect(books[0]).not.toHaveProperty("finishedOn");
    expect(books[0]).not.toHaveProperty("createdBy");
    expect(books[0]).not.toHaveProperty("normalizedTitle");
    expect(books[0]).not.toHaveProperty("version");
    expect(books[0]).not.toHaveProperty("removedAt");
  });

  it("finds published books by id and catalogue work key", async () => {
    const repository = createBooksRepository(context.db.books);
    await repository.insertPublished(sampleBook());

    await expect(
      repository.findPublishedById("approved-book"),
    ).resolves.toMatchObject({ id: "approved-book" });
    await expect(
      repository.findPublishedByCatalogWorkKey("/works/OL1W"),
    ).resolves.toMatchObject({ id: "approved-book" });
    await expect(
      repository.findPublishedByCatalogWorkKey("OL1W"),
    ).resolves.toMatchObject({ id: "approved-book" });
    await expect(
      repository.findAnyByCatalogWorkKey("/works/OL1W"),
    ).resolves.toMatchObject({ _id: "approved-book" });
  });

  it("enforces category shelf order and catalogue key uniqueness", async () => {
    const repository = createBooksRepository(context.db.books);
    await repository.insertPublished(sampleBook());

    await expect(
      repository.insertPublished(
        sampleBook({
          _id: "duplicate-order",
          catalogWorkKey: null,
          normalizedTitle: "duplicate order",
        }),
      ),
    ).rejects.toMatchObject({ code: 11000 });

    await expect(
      repository.insertPublished(
        sampleBook({
          _id: "duplicate-work",
          sortOrder: 2,
          normalizedTitle: "duplicate work",
        }),
      ),
    ).rejects.toMatchObject({ code: 11000 });
  });
});

describe("shared-platform per-user progress repositories", () => {
  it("enforces one reading progress record per user and book", async () => {
    const repository = createReadingProgressRepository(
      context.db.readingProgress,
    );
    const base = {
      userId: "usr_test_member",
      bookId: "approved-book",
      currentPage: 0,
      isRead: false,
      finishedOn: null,
      startedOn: DATE,
      totalPagesAtUpdate: 200,
      updatedAt: TIMESTAMP,
    };

    await repository.upsert(base);
    const updated = await repository.upsert({
      ...base,
      currentPage: 25,
      updatedAt: "2026-11-26T01:00:00.000Z",
    });

    expect(updated.currentPage).toBe(25);
    expect(await repository.count()).toBe(1);

    await repository.upsert({
      ...base,
      userId: "usr_other_member",
    });

    expect(await repository.count()).toBe(2);

    await expect(
      context.db.readingProgress.insertOne({
        _id: new ObjectId(),
        ...base,
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("enforces one video progress record per user and video", async () => {
    const repository = createVideoProgressRepository(context.db.videoProgress);
    const base = {
      userId: "usr_test_member",
      videoId: "welcome" as const,
      playbackTime: 12.5,
      updatedAt: TIMESTAMP,
    };

    await repository.upsert(base);
    await repository.upsert({
      ...base,
      playbackTime: 18,
      updatedAt: "2026-11-26T01:00:00.000Z",
    });

    expect(await repository.count()).toBe(1);
    await expect(
      repository.findByUserAndVideo("usr_test_member", "welcome"),
    ).resolves.toMatchObject({ playbackTime: 18 });

    await expect(
      context.db.videoProgress.insertOne({
        _id: new ObjectId(),
        ...base,
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });
});

describe("shared-platform contributions, audit and users repositories", () => {
  it("keeps pending contributions separate from published books", async () => {
    const books = createBooksRepository(context.db.books);
    const contributions = createContributionsRepository(
      context.db.contributions,
    );

    await contributions.insertPending({
      proposedBookId: "proposed-book",
      status: "pending",
      actorId: "usr_test_member",
      proposedBook: PROPOSED_BOOK,
      note: null,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      publishedBookId: null,
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    });

    expect(await contributions.countByStatus("pending")).toBe(1);
    expect(await books.countAll()).toBe(0);
    expect(await books.countPublished()).toBe(0);

    const pending = await contributions.listByStatus("pending");
    expect(pending[0]).toMatchObject({
      proposedBookId: "proposed-book",
      status: "pending",
    });
  });

  it("appends audit events and lists them by target", async () => {
    const repository = createAuditRepository(context.db.auditLog);
    const event = {
      actorId: "usr_test_member",
      actorType: "user" as const,
      action: "contribution.submit",
      targetType: "contribution" as const,
      targetId: "507f1f77bcf86cd799439011",
      requestId: "req_123",
      ipHash: "hashed-ip",
      userAgentHash: "hashed-agent",
      before: null,
      after: { status: "pending" },
      metadata: { route: "/api/v1/contributions" },
      createdAt: TIMESTAMP,
    };

    const saved = await repository.append(event);

    expect(saved._id).toBeInstanceOf(ObjectId);
    expect(await repository.count()).toBe(1);
    await expect(
      repository.listForTarget(
        "contribution",
        "507f1f77bcf86cd799439011",
      ),
    ).resolves.toHaveLength(1);
  });

  it("stores users and updates roles without exposing them in books", async () => {
    const repository = createUsersRepository(context.db.users);

    await repository.insert({
      _id: "usr_test_member",
      email: "member@example.com",
      emailNormalized: "member@example.com",
      displayName: "Test Member",
      passwordHash: "$argon2id$v=19$m=19456,t=2,p=1$dGVzdA$dGVzdA",
      emailVerified: false,
      role: "member",
      status: "active",
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
      lastSeenAt: null,
      deletedAt: null,
    });

    await expect(
      repository.findByEmailNormalized("member@example.com"),
    ).resolves.toMatchObject({ _id: "usr_test_member", role: "member" });

    await expect(
      repository.updateRole(
        "usr_test_member",
        "admin",
        "2026-11-26T01:00:00.000Z",
      ),
    ).resolves.toMatchObject({ role: "admin" });
  });

  it("reads the setup marker through the system meta repository", async () => {
    const repository = createSystemMetaRepository(context.db.systemMeta);

    await expect(repository.getSetupMarker()).resolves.toMatchObject({
      _id: "setup",
      schemaVersion: 1,
      catalogueInitializedEmpty: true,
    });
  });
});
