import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  bookResponseSchema,
  booksResponseSchema,
} from "@foxglove/shared";

import {
  closeTestContext,
  createTestContext,
  type TestContext,
} from "./helpers/test-context.js";

const SHELF_TITLES = [
  "The Hobbit",
  "Matilda",
  "The Secret Garden",
  "The Story of My Life",
  "A Brief History of Time",
  "The Diary of a Young Girl",
];

let context: TestContext;

beforeEach(async () => {
  context = await createTestContext();
});

afterEach(async () => {
  await closeTestContext(context);
});

function wait(ms = 12) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("GET /api/books", () => {
  it("returns all six unread books in shelf order", async () => {
    const response = await request(context.app).get("/api/books");

    expect(response.status).toBe(200);

    const parsed = booksResponseSchema.parse(response.body);
    expect(parsed.data).toHaveLength(6);
    expect(parsed.data.map((book) => book.title)).toEqual(SHELF_TITLES);

    for (const book of parsed.data) {
      expect(book.currentPage).toBe(0);
      expect(book.isRead).toBe(false);
      expect(book.finishedOn).toBeNull();
      expect(book.totalPages).toBeGreaterThan(0);
    }

    expect(parsed.data[0]).toMatchObject({
      id: "the-hobbit",
      author: "J. R. R. Tolkien",
      category: "fiction",
      publishedYear: 1937,
      totalPages: 310,
    });
  });
});

describe("GET /api/books/:id", () => {
  it("returns an individual challenge book", async () => {
    const response = await request(context.app).get(
      "/api/books/the-secret-garden",
    );

    expect(response.status).toBe(200);

    const parsed = bookResponseSchema.parse(response.body);
    expect(parsed.data).toMatchObject({
      id: "the-secret-garden",
      title: "The Secret Garden",
      author: "Frances Hodgson Burnett",
      category: "fiction",
      totalPages: 331,
      currentPage: 0,
      isRead: false,
      finishedOn: null,
    });
  });

  it("returns 404 for an unknown, well-formed book id", async () => {
    const response = await request(context.app).get(
      "/api/books/not-a-real-book",
    );

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOK_NOT_FOUND");
  });

  it("returns 400 for a malformed book id", async () => {
    const response = await request(context.app).get("/api/books/THE-HOBBIT");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("PUT /api/books/:id", () => {
  it("marks a book as read, completes it, and is idempotent", async () => {
    const firstResponse = await request(context.app)
      .put("/api/books/the-hobbit")
      .send({ isRead: true });

    expect(firstResponse.status).toBe(200);

    const first = bookResponseSchema.parse(firstResponse.body).data;
    expect(first.isRead).toBe(true);
    expect(first.currentPage).toBe(first.totalPages);
    expect(first.finishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    await wait();

    const secondResponse = await request(context.app)
      .put("/api/books/the-hobbit")
      .send({ isRead: true });

    const second = bookResponseSchema.parse(secondResponse.body).data;

    expect(second.finishedOn).toBe(first.finishedOn);
    expect(second.updatedAt).toBe(first.updatedAt);
    expect(second.createdAt).toBe(first.createdAt);
  });

  it("marks a book as unread and resets its progress", async () => {
    await request(context.app)
      .put("/api/books/matilda")
      .send({ isRead: true });

    const response = await request(context.app)
      .put("/api/books/matilda")
      .send({ isRead: false });

    expect(response.status).toBe(200);

    const book = bookResponseSchema.parse(response.body).data;
    expect(book.isRead).toBe(false);
    expect(book.currentPage).toBe(0);
    expect(book.finishedOn).toBeNull();

    await wait();

    const repeatedResponse = await request(context.app)
      .put("/api/books/matilda")
      .send({ isRead: false });

    const repeated = bookResponseSchema.parse(repeatedResponse.body).data;
    expect(repeated.updatedAt).toBe(book.updatedAt);
  });

  it("rejects missing, mistyped, and extra status fields", async () => {
    const cases = [
      {},
      { isRead: "true" },
      { isRead: 1 },
      { isRead: null },
      { isRead: true, currentPage: 20 },
    ];

    for (const body of cases) {
      const response = await request(context.app)
        .put("/api/books/the-hobbit")
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("returns 404 for an unknown book", async () => {
    const response = await request(context.app)
      .put("/api/books/not-a-real-book")
      .send({ isRead: true });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOK_NOT_FOUND");
  });
});

describe("PUT /api/books/:id/progress", () => {
  it("updates page progress and derives reading status", async () => {
    const partialResponse = await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 100 });

    expect(partialResponse.status).toBe(200);

    const partial = bookResponseSchema.parse(partialResponse.body).data;
    expect(partial.currentPage).toBe(100);
    expect(partial.isRead).toBe(false);
    expect(partial.finishedOn).toBeNull();

    const finishedResponse = await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 310 });

    expect(finishedResponse.status).toBe(200);

    const finished = bookResponseSchema.parse(finishedResponse.body).data;
    expect(finished.currentPage).toBe(310);
    expect(finished.isRead).toBe(true);
    expect(finished.finishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    await wait();

    const repeatedResponse = await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 310 });

    const repeated = bookResponseSchema.parse(repeatedResponse.body).data;
    expect(repeated.finishedOn).toBe(finished.finishedOn);
    expect(repeated.updatedAt).toBe(finished.updatedAt);
  });

  it("resets finished state when progress moves back below the last page", async () => {
    await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 310 });

    const response = await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 120 });

    const book = bookResponseSchema.parse(response.body).data;
    expect(book.currentPage).toBe(120);
    expect(book.isRead).toBe(false);
    expect(book.finishedOn).toBeNull();
  });

  it("does not change timestamps when the same partial page is saved twice", async () => {
    const firstResponse = await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 90 });

    const first = bookResponseSchema.parse(firstResponse.body).data;

    await wait();

    const secondResponse = await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 90 });

    const second = bookResponseSchema.parse(secondResponse.body).data;

    expect(second.currentPage).toBe(90);
    expect(second.updatedAt).toBe(first.updatedAt);
  });

  it("rejects negative, fractional, non-numeric, missing, and excessive pages", async () => {
    const invalidBodies = [
      {},
      { page: -1 },
      { page: 1.5 },
      { page: "10" },
      { page: null },
      { page: true },
      { page: 311 },
    ];

    for (const body of invalidBodies) {
      const response = await request(context.app)
        .put("/api/books/the-hobbit/progress")
        .send(body);

      expect(response.status).toBe(400);
    }

    const excessive = await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 311 });

    expect(excessive.body.error.code).toBe("PAGE_OUT_OF_RANGE");
  });

  it("does not change a book when an excessive page is rejected", async () => {
    await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 311 });

    const response = await request(context.app).get(
      "/api/books/the-hobbit",
    );

    const book = bookResponseSchema.parse(response.body).data;
    expect(book.currentPage).toBe(0);
    expect(book.isRead).toBe(false);
    expect(book.finishedOn).toBeNull();
  });

  it("returns 404 for an unknown book", async () => {
    const response = await request(context.app)
      .put("/api/books/not-a-real-book/progress")
      .send({ page: 10 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOK_NOT_FOUND");
  });
});
