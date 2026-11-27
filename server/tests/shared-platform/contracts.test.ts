import { describe, expect, it } from "vitest";

import {
  auditEventSchema,
  authEmailSchema,
  authPasswordSchema,
  contributionSchema,
  loginRequestSchema,
  meProfileSchema,
  registerRequestSchema,
  personalBookSchema,
  publicBookSchema,
  readingProgressSchema,
  sharedBookMetadataSchema,
  sharedDatabaseSetupStatusSchema,
  userProfileSchema,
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
    expect(
      sharedBookMetadataSchema.safeParse({
        ...METADATA,
        totalPages: 0,
      }).success,
    ).toBe(false);

    expect(
      sharedBookMetadataSchema.safeParse({
        ...METADATA,
        catalogWorkKey: "OL1W",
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

  it("validates user profiles without private auth or email fields", () => {
    const profile = {
      id: "usr_test_member",
      displayName: "Test Member",
      role: "member",
      status: "active",
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
      lastSeenAt: null,
    };

    expect(userProfileSchema.safeParse(profile).success).toBe(true);
    expect(
      userProfileSchema.safeParse({
        ...profile,
        email: "private@example.com",
      }).success,
    ).toBe(false);
  });

  it("normalizes registration input and rejects role escalation", () => {
    const parsed = registerRequestSchema.parse({
      email: "Reader@Example.com",
      displayName: "  Test Reader  ",
      password: "correct horse battery staple",
    });

    expect(parsed.email).toBe("reader@example.com");
    expect(parsed.displayName).toBe("Test Reader");
    expect(authEmailSchema.safeParse("not-an-email").success).toBe(false);
    expect(authPasswordSchema.safeParse("short").success).toBe(false);
    expect(
      registerRequestSchema.safeParse({
        ...parsed,
        role: "admin",
      }).success,
    ).toBe(false);
    expect(
      loginRequestSchema.safeParse({
        email: "Reader@Example.com",
        password: "password",
      }).success,
    ).toBe(true);
  });

  it("validates the signed-in member profile including moderator roles", () => {
    const profile = {
      id: "usr_test_member",
      displayName: "Test Member",
      email: "member@example.com",
      emailVerified: false,
      role: "moderator",
      status: "active",
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
      lastSeenAt: TIMESTAMP,
    };

    expect(meProfileSchema.safeParse(profile).success).toBe(true);
    expect(
      meProfileSchema.safeParse({
        ...profile,
        role: "owner",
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
        status: "published",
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

  it("validates the database setup status contract", () => {
    const status = {
      databaseName: "foxglove_shared_library",
      setupComplete: true,
      schemaVersion: 1,
      indexesVerified: true,
      collections: ["books", "users"],
      counts: {
        books: 0,
        users: 0,
        readingProgress: 0,
        videoProgress: 0,
        contributions: 0,
        auditLog: 0,
        authSessions: 0,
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
