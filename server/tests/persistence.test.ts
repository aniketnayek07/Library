import request from "supertest";
import { describe, expect, it } from "vitest";

import { booksResponseSchema } from "@foxglove/shared";

import {
  closeTestContext,
  createTestContext,
  type TestContext,
} from "./helpers/test-context.js";

describe("database persistence across a server restart", () => {
  it("keeps reading progress and does not duplicate seeded books", async () => {
    const databaseName = `foxglove_persistence_${Date.now()}`;

    let first: TestContext | null = null;
    let second: TestContext | null = null;

    try {
      first = await createTestContext({ databaseName });

      const progressResponse = await request(first.app)
        .put("/api/books/the-hobbit/progress")
        .send({ page: 77 });

      expect(progressResponse.status).toBe(200);

      const readResponse = await request(first.app)
        .put("/api/books/matilda")
        .send({ isRead: true });

      const readBook = readResponse.body.data as {
        finishedOn: string;
        updatedAt: string;
      };

      expect(readResponse.status).toBe(200);
      expect(readBook.finishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      await first.db.close();
      first = null;

      // Reopening and re-initializing represents a backend restart.
      second = await createTestContext({ databaseName });

      const allResponse = await request(second.app).get("/api/books");
      expect(allResponse.status).toBe(200);

      const books = booksResponseSchema.parse(allResponse.body).data;
      expect(books).toHaveLength(6);

      const hobbit = books.find((book) => book.id === "the-hobbit");
      const matilda = books.find((book) => book.id === "matilda");

      expect(hobbit).toMatchObject({
        currentPage: 77,
        isRead: false,
        finishedOn: null,
      });
      expect(matilda).toMatchObject({
        currentPage: 240,
        isRead: true,
        finishedOn: readBook.finishedOn,
        updatedAt: readBook.updatedAt,
      });
    } finally {
      if (first) await first.db.close();
      if (second) await closeTestContext(second);
    }
  });
});
