import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  addBookRequestSchema,
  addBookResponseSchema,
  apiErrorResponseSchema,
  bookAlreadyExistsErrorSchema,
  bookProgressUpdateSchema,
  bookSchema,
  bookStatusUpdateSchema,
  booksResponseSchema,
  catalogBookSchema,
  catalogSearchDataSchema,
  catalogSearchQuerySchema,
  catalogWorkKeySchema,
  catalogWorkSchema,
  videoProgressResponseSchema,
  videoProgressSchema,
  videoProgressUpdateSchema,
} from "@foxglove/shared";

import {
  closeTestContext,
  createTestContext,
  type TestContext,
} from "./helpers/test-context.js";

let context: TestContext;

beforeAll(async () => {
  context = await createTestContext();
});

afterAll(async () => {
  await closeTestContext(context);
});

const VALID_BOOK = {
  id: "the-hobbit",
  title: "The Hobbit",
  author: "J. R. R. Tolkien",
  category: "fiction",
  cover: "/covers/the-hobbit.svg",
  coverTint: "#e3e9dc",
  blurb: "A quiet adventure begins at the door.",
  catalogWorkKey: null,
  publishedYear: 1937,
  totalPages: 310,
  currentPage: 100,
  isRead: false,
  finishedOn: null,
  createdAt: "2026-11-24T00:00:00.000Z",
  updatedAt: "2026-11-24T00:00:00.000Z",
};

const VALID_CATALOG_BOOK = {
  workKey: "/works/OL1W",
  title: "A Catalogue Book",
  authors: ["An Author"],
  publicationYear: 1997,
  coverId: 12345,
  coverUrl: "https://covers.openlibrary.org/b/id/12345-M.jpg",
  isbn: "9780747532699",
  subjects: ["Fantasy"],
  openLibraryUrl: "https://openlibrary.org/works/OL1W",
};

describe("shared book schemas", () => {
  it("validates a consistent book response", () => {
    expect(bookSchema.safeParse(VALID_BOOK).success).toBe(true);
    expect(
      bookSchema.safeParse({
        ...VALID_BOOK,
        currentPage: 310,
        isRead: true,
        finishedOn: "2026-11-24",
      }).success,
    ).toBe(true);
  });

  it("rejects page and read-state inconsistencies", () => {
    expect(
      bookSchema.safeParse({ ...VALID_BOOK, currentPage: 311 }).success,
    ).toBe(false);
    expect(
      bookSchema.safeParse({
        ...VALID_BOOK,
        currentPage: 310,
        isRead: true,
        finishedOn: null,
      }).success,
    ).toBe(false);
    expect(
      bookSchema.safeParse({
        ...VALID_BOOK,
        currentPage: 0,
        isRead: true,
        finishedOn: "2026-11-24",
      }).success,
    ).toBe(false);
  });

  it("validates status and progress update bodies", () => {
    expect(bookStatusUpdateSchema.safeParse({ isRead: true }).success).toBe(
      true,
    );
    expect(bookProgressUpdateSchema.safeParse({ page: 0 }).success).toBe(
      true,
    );

    for (const body of [
      {},
      { isRead: "true" },
      { isRead: 1 },
      { isRead: true, extra: 1 },
    ]) {
      expect(bookStatusUpdateSchema.safeParse(body).success).toBe(false);
    }

    for (const body of [
      { page: -1 },
      { page: 1.5 },
      { page: "10" },
      { page: 10, extra: true },
    ]) {
      expect(bookProgressUpdateSchema.safeParse(body).success).toBe(false);
    }
  });
});

describe("shared add-book schemas", () => {
  it("parses the public category, work key, and page count", () => {
    expect(
      addBookRequestSchema.parse({
        workKey: "/works/OL123W",
        category: "Fiction",
        totalPages: 223,
      }),
    ).toEqual({
      workKey: "OL123W",
      category: "fiction",
      totalPages: 223,
    });

    expect(
      addBookRequestSchema.parse({
        workKey: "OL456W",
        category: "Nonfiction",
        totalPages: 100,
      }),
    ).toEqual({
      workKey: "OL456W",
      category: "nonfiction",
      totalPages: 100,
    });
  });

  it("rejects malformed, untrusted, and boundary-breaking add requests", () => {
    const valid = {
      workKey: "/works/OL123W",
      category: "Fiction",
      totalPages: 223,
    };

    for (const body of [
      {},
      { ...valid, workKey: "not-a-work" },
      { ...valid, category: "fiction" },
      { ...valid, category: "Other" },
      { ...valid, totalPages: 0 },
      { ...valid, totalPages: -1 },
      { ...valid, totalPages: 1.5 },
      { ...valid, totalPages: "223" },
      { ...valid, title: "Client supplied title" },
    ]) {
      expect(addBookRequestSchema.safeParse(body).success).toBe(false);
    }
  });

  it("reuses the canonical book response and duplicate error envelope", () => {
    const book = {
      ...VALID_BOOK,
      catalogWorkKey: "/works/OL123W",
      publishedYear: null,
    };

    expect(
      addBookResponseSchema.safeParse({ data: book }).success,
    ).toBe(true);
    expect(
      bookAlreadyExistsErrorSchema.safeParse({
        error: {
          code: "BOOK_ALREADY_EXISTS",
          message: "This book is already in the library.",
        },
      }).success,
    ).toBe(true);
    expect(
      bookAlreadyExistsErrorSchema.safeParse({
        error: {
          code: "BOOK_NOT_FOUND",
          message: "Not a duplicate.",
        },
      }).success,
    ).toBe(false);
  });
});

describe("shared video schemas", () => {
  it("validates request and response contracts", () => {
    expect(
      videoProgressUpdateSchema.safeParse({ playbackTime: 0 }).success,
    ).toBe(true);
    expect(
      videoProgressSchema.safeParse({
        playbackTime: 155,
        updatedAt: "2026-11-24T00:00:00.000Z",
      }).success,
    ).toBe(true);
    expect(
      videoProgressSchema.safeParse({ playbackTime: 0, updatedAt: null })
        .success,
    ).toBe(true);
  });

  it("rejects invalid playback positions", () => {
    for (const value of [-1, "155", null, undefined, Number.NaN, Infinity]) {
      expect(
        videoProgressUpdateSchema.safeParse({ playbackTime: value }).success,
      ).toBe(false);
    }

    expect(
      videoProgressUpdateSchema.safeParse({
        playbackTime: 10,
        extra: true,
      }).success,
    ).toBe(false);
  });
});

describe("shared catalogue schemas", () => {
  it("coerces and bounds search query parameters", () => {
    expect(catalogSearchQuerySchema.parse({ q: "harry" })).toEqual({
      q: "harry",
      page: 1,
      limit: 10,
    });

    expect(
      catalogSearchQuerySchema.parse({
        q: "  harry  ",
        page: "2",
        limit: "20",
      }),
    ).toEqual({
      q: "harry",
      page: 2,
      limit: 20,
    });

    for (const query of [
      {},
      { q: "" },
      { q: "harry", page: 0 },
      { q: "harry", page: 1_001 },
      { q: "harry", limit: 0 },
      { q: "harry", limit: 21 },
    ]) {
      expect(catalogSearchQuerySchema.safeParse(query).success).toBe(false);
    }
  });

  it("normalizes valid work keys and rejects invalid keys", () => {
    expect(catalogWorkKeySchema.parse("OL123W")).toBe("OL123W");
    expect(catalogWorkKeySchema.parse("/works/OL123W")).toBe("OL123W");
    expect(catalogWorkKeySchema.parse("works/OL123W")).toBe("OL123W");
    expect(
      catalogWorkKeySchema.parse(
        "https://openlibrary.org/works/OL123W",
      ),
    ).toBe("OL123W");

    for (const key of ["", "not-a-work", "OL123", "/authors/OL123A"]) {
      expect(catalogWorkKeySchema.safeParse(key).success).toBe(false);
    }
  });

  it("validates normalized catalogue books and cover consistency", () => {
    expect(catalogBookSchema.safeParse(VALID_CATALOG_BOOK).success).toBe(
      true,
    );
    expect(
      catalogBookSchema.safeParse({
        ...VALID_CATALOG_BOOK,
        coverId: null,
        coverUrl: null,
      }).success,
    ).toBe(true);
    expect(
      catalogBookSchema.safeParse({
        ...VALID_CATALOG_BOOK,
        coverId: null,
      }).success,
    ).toBe(false);
  });

  it("validates pagination metadata and result bounds", () => {
    const valid = {
      query: "harry",
      page: 1,
      pageSize: 10,
      totalResults: 37,
      totalPages: 4,
      results: [VALID_CATALOG_BOOK],
    };

    expect(catalogSearchDataSchema.safeParse(valid).success).toBe(true);
    expect(
      catalogSearchDataSchema.safeParse({
        ...valid,
        totalPages: 5,
      }).success,
    ).toBe(false);
    expect(
      catalogSearchDataSchema.safeParse({
        ...valid,
        pageSize: 1,
        totalPages: 37,
        results: [VALID_CATALOG_BOOK, VALID_CATALOG_BOOK],
      }).success,
    ).toBe(false);
  });

  it("validates work details and cover consistency", () => {
    const work = {
      workKey: "/works/OL1W",
      title: "A Work",
      description: null,
      authors: ["An Author"],
      publicationYear: 1997,
      coverId: 12345,
      coverUrl: "https://covers.openlibrary.org/b/id/12345-M.jpg",
      subjects: ["Fantasy"],
      openLibraryUrl: "https://openlibrary.org/works/OL1W",
      editionKey: null,
      pageCount: null,
      publisher: null,
      publishedDate: null,
      isbn10: null,
      isbn13: null,
      language: null,
    };

    expect(catalogWorkSchema.safeParse(work).success).toBe(true);
    expect(
      catalogWorkSchema.safeParse({
        ...work,
        coverId: null,
        coverUrl: null,
      }).success,
    ).toBe(true);
    expect(
      catalogWorkSchema.safeParse({
        ...work,
        coverId: null,
      }).success,
    ).toBe(false);
  });
});

describe("API response and error contracts", () => {
  it("matches shared success schemas", async () => {
    const books = await request(context.app).get("/api/books");
    expect(booksResponseSchema.safeParse(books.body).success).toBe(true);

    const video = await request(context.app).get("/api/video/progress");
    expect(videoProgressResponseSchema.safeParse(video.body).success).toBe(
      true,
    );
  });

  it("uses the shared error envelope for all error classes", async () => {
    const responses = [
      await request(context.app).get("/api/books/not-a-real-book"),
      await request(context.app).put("/api/books/the-hobbit").send({}),
      await request(context.app)
        .put("/api/books/the-hobbit/progress")
        .send({ page: 999 }),
      await request(context.app).get("/api/does-not-exist"),
      await request(context.app)
        .post("/api/health")
        .set("Content-Type", "application/json")
        .send('{"isRead":'),
      await request(context.app).get("/api/catalog/search"),
    ];

    for (const response of responses) {
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(apiErrorResponseSchema.safeParse(response.body).success).toBe(
        true,
      );
    }
  });

  it("includes structured details for validated errors", async () => {
    const response = await request(context.app)
      .put("/api/books/the-hobbit")
      .send({ isRead: "true" });

    const parsed = apiErrorResponseSchema.parse(response.body);
    expect(parsed.error.code).toBe("VALIDATION_ERROR");
    expect(parsed.error.details?.length).toBeGreaterThan(0);
    expect(parsed.error.details?.[0].path).toBe("isRead");
  });
});
