import { describe, expect, it } from "vitest";

import {
  addBookRequestSchema,
  auditEventSchema,
  bookSchema,
  contributionSchema,
  personalBookSchema,
  publicBookSchema,
  publicBooksPageResponseSchema,
  publicCataloguePaginationSchema,
  publicCatalogueQuerySchema,
  publicCatalogueStatsResponseSchema,
  publicCatalogueStatsSchema,
  readingProgressSchema,
  sharedBookMetadataSchema,
  sharedBookMetadataWithProvenanceSchema,
  sharedBookProvenanceSchema,
  sharedDatabaseSetupStatusSchema,
  userVideoProgressSchema,
} from "@foxglove/shared";

const TIMESTAMP = "2026-11-26T00:00:00.000Z";
const DATE = "2026-11-26";

const METADATA = {
  title: "A Shared Book",
  author: "A. Writer",
  category: "fiction" as const,
  cover: "/covers/placeholder.svg",
  coverTint: "#e8e2d6",
  blurb: "A book in the shared catalogue.",
  catalogWorkKey: "/works/OL1W",
  publishedYear: 2020,
  totalPages: 200,
};

const PUBLIC_BOOK = {
  id: "a-shared-book",
  ...METADATA,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
};

describe("shared-platform public contracts", () => {
  it("validates public book metadata without reading progress", () => {
    expect(publicBookSchema.safeParse(PUBLIC_BOOK).success).toBe(true);

    for (const extra of [
      { currentPage: 10 },
      { isRead: false },
      { finishedOn: null },
      { userId: "usr_test" },
    ]) {
      expect(
        publicBookSchema.safeParse({ ...PUBLIC_BOOK, ...extra }).success,
      ).toBe(false);
    }
  });

  it("rejects invalid page counts and work keys", () => {
    for (const totalPages of [0, -1, 12.5, "200"]) {
      expect(
        sharedBookMetadataSchema.safeParse({
          ...METADATA,
          totalPages,
        }).success,
      ).toBe(false);
    }

    expect(
      sharedBookMetadataSchema.safeParse({
        ...METADATA,
        catalogWorkKey: "OL1W",
      }).success,
    ).toBe(false);
  });

  it("accepts known and unknown shared page counts", () => {
    expect(sharedBookMetadataSchema.safeParse(METADATA).success).toBe(
      true,
    );
    expect(
      sharedBookMetadataSchema.safeParse({
        ...METADATA,
        totalPages: null,
      }).success,
    ).toBe(true);
    expect(
      publicBookSchema.safeParse({
        ...PUBLIC_BOOK,
        totalPages: null,
      }).success,
    ).toBe(true);
  });

  it("validates edition metadata provenance and contradictions", () => {
    const valid = {
      ...METADATA,
      editionKey: "/books/OL1708777M",
      pageCountSource: "openlibrary-edition",
      metadataFetchedAt: TIMESTAMP,
    };

    expect(
      sharedBookMetadataWithProvenanceSchema.safeParse(valid).success,
    ).toBe(true);
    expect(
      sharedBookMetadataWithProvenanceSchema.safeParse({
        ...METADATA,
        totalPages: null,
        editionKey: "/books/OL1708777M",
        pageCountSource: null,
        metadataFetchedAt: TIMESTAMP,
      }).success,
    ).toBe(true);

    expect(
      sharedBookProvenanceSchema.safeParse({
        editionKey: "/books/OL1W",
        pageCountSource: "openlibrary-edition",
        metadataFetchedAt: TIMESTAMP,
      }).success,
    ).toBe(false);
    expect(
      sharedBookProvenanceSchema.safeParse({
        editionKey: "/books/OL1M",
        pageCountSource: "manual",
        metadataFetchedAt: TIMESTAMP,
      }).success,
    ).toBe(false);
    expect(
      sharedBookProvenanceSchema.safeParse({
        editionKey: "/books/OL1M",
        pageCountSource: "openlibrary-edition",
        metadataFetchedAt: "not-a-timestamp",
      }).success,
    ).toBe(false);
    expect(
      sharedBookMetadataWithProvenanceSchema.safeParse({
        ...valid,
        totalPages: null,
      }).success,
    ).toBe(false);
    expect(
      sharedBookMetadataWithProvenanceSchema.safeParse({
        ...valid,
        editionKey: null,
      }).success,
    ).toBe(false);
    expect(
      sharedBookMetadataWithProvenanceSchema.safeParse({
        ...valid,
        metadataFetchedAt: null,
      }).success,
    ).toBe(false);
    expect(
      sharedBookMetadataWithProvenanceSchema.safeParse({
        ...valid,
        unexpected: true,
      }).success,
    ).toBe(false);
  });

  it("keeps provenance internal to public book DTOs", () => {
    expect(
      publicBookSchema.safeParse({
        ...PUBLIC_BOOK,
        editionKey: "/books/OL1M",
        pageCountSource: "openlibrary-edition",
        metadataFetchedAt: TIMESTAMP,
      }).success,
    ).toBe(false);
  });

  it("allows personal book progress only in the personal contract", () => {
    const personalBook = {
      ...PUBLIC_BOOK,
      progress: {
        currentPage: 10,
        isRead: false,
        finishedOn: null,
        startedOn: DATE,
        totalPagesAtUpdate: 200,
        updatedAt: TIMESTAMP,
      },
    };

    expect(personalBookSchema.safeParse(personalBook).success).toBe(true);
    expect(
      publicBookSchema.safeParse(personalBook).success,
    ).toBe(false);
  });

  it("validates reading progress consistency", () => {
    const progress = {
      userId: "usr_test_member",
      bookId: "a-shared-book",
      currentPage: 10,
      isRead: false,
      finishedOn: null,
      startedOn: DATE,
      totalPagesAtUpdate: 200,
      updatedAt: TIMESTAMP,
    };

    expect(readingProgressSchema.safeParse(progress).success).toBe(true);
    expect(
      readingProgressSchema.safeParse({
        ...progress,
        currentPage: 201,
      }).success,
    ).toBe(false);
    expect(
      readingProgressSchema.safeParse({
        ...progress,
        currentPage: 200,
        isRead: true,
        finishedOn: null,
      }).success,
    ).toBe(false);
  });

  it("validates per-user video progress", () => {
    expect(
      userVideoProgressSchema.safeParse({
        userId: "usr_test_member",
        videoId: "welcome",
        playbackTime: 12.5,
        updatedAt: TIMESTAMP,
      }).success,
    ).toBe(true);

    expect(
      userVideoProgressSchema.safeParse({
        userId: "usr_test_member",
        videoId: "welcome",
        playbackTime: -1,
        updatedAt: TIMESTAMP,
      }).success,
    ).toBe(false);
  });
});

describe("shared-platform public catalogue contracts", () => {
  it("applies catalogue query defaults and validates filters", () => {
    expect(publicCatalogueQuerySchema.parse({})).toEqual({
      category: "all",
      page: 1,
      limit: 12,
      sort: "recent",
    });

    expect(
      publicCatalogueQuerySchema.parse({
        q: "  Dune  ",
        category: "fiction",
        page: "2",
        limit: "48",
        sort: "title",
      }),
    ).toMatchObject({
      q: "Dune",
      category: "fiction",
      page: 2,
      limit: 48,
      sort: "title",
    });

    for (const invalid of [
      { page: 0 },
      { page: 1.5 },
      { limit: 0 },
      { limit: 49 },
      { category: "poetry" },
      { sort: "published" },
    ]) {
      expect(
        publicCatalogueQuerySchema.safeParse(invalid).success,
      ).toBe(false);
    }

    expect(
      publicCatalogueQuerySchema.safeParse({ q: " " }).success,
    ).toBe(true);
  });

  it("validates zero and populated pagination without extrapolation", () => {
    expect(
      publicCataloguePaginationSchema.safeParse({
        page: 1,
        pageSize: 12,
        totalResults: 0,
        totalPages: 0,
      }).success,
    ).toBe(true);
    expect(
      publicCataloguePaginationSchema.safeParse({
        page: 1,
        pageSize: 12,
        totalResults: 25,
        totalPages: 3,
      }).success,
    ).toBe(true);
    expect(
      publicCataloguePaginationSchema.safeParse({
        page: 1,
        pageSize: 12,
        totalResults: 25,
        totalPages: 2,
      }).success,
    ).toBe(false);
    expect(
      publicCataloguePaginationSchema.safeParse({
        page: 1,
        pageSize: 12,
        totalResults: -1,
        totalPages: 0,
      }).success,
    ).toBe(false);
  });

  it("validates empty and populated public page responses", () => {
    expect(
      publicBooksPageResponseSchema.safeParse({
        data: [],
        pagination: {
          page: 1,
          pageSize: 12,
          totalResults: 0,
          totalPages: 0,
        },
      }).success,
    ).toBe(true);
    expect(
      publicBooksPageResponseSchema.safeParse({
        data: [PUBLIC_BOOK],
        pagination: {
          page: 1,
          pageSize: 12,
          totalResults: 1,
          totalPages: 1,
        },
      }).success,
    ).toBe(true);
    expect(
      publicBooksPageResponseSchema.safeParse({
        data: [PUBLIC_BOOK, PUBLIC_BOOK],
        pagination: {
          page: 1,
          pageSize: 1,
          totalResults: 2,
          totalPages: 2,
        },
      }).success,
    ).toBe(false);
  });

  it("validates public statistics and rejects private fields", () => {
    expect(
      publicCatalogueStatsSchema.safeParse({
        totalBooks: 0,
        fictionBooks: 0,
        nonfictionBooks: 0,
      }).success,
    ).toBe(true);
    expect(
      publicCatalogueStatsSchema.safeParse({
        totalBooks: 5,
        fictionBooks: 3,
        nonfictionBooks: 2,
      }).success,
    ).toBe(true);
    expect(
      publicCatalogueStatsSchema.safeParse({
        totalBooks: 1,
        fictionBooks: 1,
        nonfictionBooks: 0,
        users: 10,
      }).success,
    ).toBe(false);
    expect(
      publicCatalogueStatsSchema.safeParse({
        totalBooks: -1,
        fictionBooks: 0,
        nonfictionBooks: 0,
      }).success,
    ).toBe(false);
    expect(
      publicCatalogueStatsSchema.safeParse({
        totalBooks: 2.5,
        fictionBooks: 1,
        nonfictionBooks: 1.5,
      }).success,
    ).toBe(false);
    expect(
      publicCatalogueStatsSchema.safeParse({
        totalBooks: 3,
        fictionBooks: 1,
        nonfictionBooks: 1,
      }).success,
    ).toBe(false);
    expect(
      publicCatalogueStatsResponseSchema.safeParse({
        data: {
          totalBooks: 0,
          fictionBooks: 0,
          nonfictionBooks: 0,
        },
      }).success,
    ).toBe(true);
  });
});

describe("shared-platform contribution and audit contracts", () => {
  it("validates a pending contribution separately from a book", () => {
    const contribution = {
      id: "507f1f77bcf86cd799439011",
      proposedBookId: "proposed-book",
      status: "pending",
      actorId: "usr_test_member",
      proposedBook: METADATA,
      note: "Please review this edition.",
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      publishedBookId: null,
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    };

    expect(contributionSchema.safeParse(contribution).success).toBe(true);
    expect(
      contributionSchema.safeParse({
        ...contribution,
        proposedBook: { ...METADATA, totalPages: null },
      }).success,
    ).toBe(true);
    expect(
      contributionSchema.safeParse({
        ...contribution,
        status: "published",
      }).success,
    ).toBe(false);
    expect(
      contributionSchema.safeParse({
        ...contribution,
        unexpected: true,
      }).success,
    ).toBe(false);
  });

  it("validates an audit event without secrets", () => {
    const event = {
      id: "507f1f77bcf86cd799439012",
      actorId: "usr_test_member",
      actorType: "user",
      action: "contribution.submit",
      targetType: "contribution",
      targetId: "507f1f77bcf86cd799439011",
      requestId: "req_123",
      ipHash: "hashed-ip",
      userAgentHash: "hashed-agent",
      before: null,
      after: { status: "pending" },
      metadata: { route: "/api/v1/contributions" },
      createdAt: TIMESTAMP,
    };

    expect(auditEventSchema.safeParse(event).success).toBe(true);
    expect(
      auditEventSchema.safeParse({
        ...event,
        actorType: "superuser",
      }).success,
    ).toBe(false);
  });

  it("allows legacy books without a verified page count", () => {
    const legacyBook = {
      id: "legacy-book",
      title: "Legacy Book",
      author: "L. Writer",
      category: "fiction",
      cover: "/covers/placeholder.svg",
      coverTint: "#e8e2d6",
      blurb: "A legacy book.",
      catalogWorkKey: null,
      publishedYear: null,
      totalPages: 200,
      currentPage: 0,
      isRead: false,
      finishedOn: null,
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
    };

    expect(bookSchema.safeParse(legacyBook).success).toBe(true);
    expect(
      bookSchema.safeParse({ ...legacyBook, totalPages: null }).success,
    ).toBe(true);
    expect(
      bookSchema.safeParse({
        ...legacyBook,
        totalPages: null,
        isRead: true,
        finishedOn: "2026-11-27",
      }).success,
    ).toBe(false);
    expect(
      addBookRequestSchema.safeParse({
        workKey: "/works/OL1W",
        category: "Fiction",
      }).success,
    ).toBe(true);
    expect(
      addBookRequestSchema.safeParse({
        workKey: "/works/OL1W",
        category: "Fiction",
        totalPages: null,
      }).success,
    ).toBe(false);
  });

  it("validates the database setup status contract", () => {
    const status = {
      databaseName: "foxglove_shared_library",
      setupComplete: true,
      schemaVersion: 1,
      indexesVerified: true,
      collections: ["books", "users"],
      counts: {
        books: 0,
        readingProgress: 0,
        videoProgress: 0,
        contributions: 0,
        auditLog: 0,
        systemMeta: 1,
      },
    };

    expect(sharedDatabaseSetupStatusSchema.safeParse(status).success).toBe(
      true,
    );
    expect(
      sharedDatabaseSetupStatusSchema.safeParse({
        ...status,
        counts: { ...status.counts, books: -1 },
      }).success,
    ).toBe(false);
  });
});
