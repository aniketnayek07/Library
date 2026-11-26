import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { initializeDatabase } from "../src/database/index.js";
import { SEED_BOOKS } from "../src/database/seed.js";
import {
  closeTestContext,
  createTestContext,
  type TestContext,
} from "./helpers/test-context.js";

let context: TestContext;

beforeEach(async () => {
  context = await createTestContext();
});

afterEach(async () => {
  await closeTestContext(context);
});

describe("MongoDB initialization", () => {
  it("creates the books and video progress collections plus indexes", async () => {
    const collections = await context.db.db
      .listCollections({}, { nameOnly: true })
      .toArray();

    expect(collections.map((collection) => collection.name).sort()).toEqual([
      "books",
      "video_progress",
    ]);

    const indexes = await context.db.books.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "uniq_books_sort_order",
          unique: true,
        }),
        expect.objectContaining({
          name: "idx_books_category_sort",
          key: { category: 1, sortOrder: 1 },
        }),
        expect.objectContaining({
          name: "uniq_books_catalog_work_key",
          unique: true,
          partialFilterExpression: {
            catalogWorkKey: { $type: "string" },
          },
        }),
      ]),
    );
  });

  it("seeds exactly six unread challenge books in shelf order", async () => {
    const books = await context.db.books
      .find()
      .sort({ sortOrder: 1 })
      .toArray();

    expect(books).toHaveLength(6);
    expect(books.map((book) => book.title)).toEqual([
      "The Hobbit",
      "Matilda",
      "The Secret Garden",
      "The Story of My Life",
      "A Brief History of Time",
      "The Diary of a Young Girl",
    ]);
    expect(books.map((book) => book.category)).toEqual([
      "fiction",
      "fiction",
      "fiction",
      "nonfiction",
      "nonfiction",
      "nonfiction",
    ]);

    for (const [index, book] of books.entries()) {
      const seed = SEED_BOOKS[index];

      expect(book).toMatchObject({
        _id: seed.id,
        author: seed.author,
        cover: seed.cover,
        coverTint: seed.coverTint,
        blurb: seed.blurb,
        catalogWorkKey: null,
        publishedYear: seed.publishedYear,
        totalPages: seed.totalPages,
        currentPage: 0,
        isRead: false,
        finishedOn: null,
        sortOrder: seed.sortOrder,
      });
    }
  });

  it("is idempotent when initialized repeatedly", async () => {
    await initializeDatabase(context.db);
    await initializeDatabase(context.db);

    expect(await context.db.books.countDocuments()).toBe(6);
  });

  it("does not overwrite existing reading progress when initialized again", async () => {
    const updatedAt = new Date().toISOString();

    await context.db.books.updateOne(
      { _id: "the-hobbit" },
      { $set: { currentPage: 42, updatedAt } },
    );

    await initializeDatabase(context.db);

    const book = await context.db.books.findOne({ _id: "the-hobbit" });

    expect(book).toMatchObject({
      currentPage: 42,
      isRead: false,
      finishedOn: null,
      updatedAt,
    });
    expect(await context.db.books.countDocuments()).toBe(6);
  });

  it("enforces unique shelf order", async () => {
    const timestamp = new Date().toISOString();

    await expect(
      context.db.books.insertOne({
        _id: "duplicate-sort-order",
        title: "Duplicate Shelf Order",
        author: "A. Writer",
        category: "fiction",
        cover: "/covers/placeholder.svg",
        coverTint: "#e8e2d6",
        blurb: "A test record.",
        catalogWorkKey: null,
        publishedYear: 2000,
        totalPages: 100,
        currentPage: 0,
        isRead: false,
        finishedOn: null,
        sortOrder: 1,
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("enforces unique non-null catalogue work keys", async () => {
    await context.db.books.updateOne(
      { _id: "matilda" },
      { $set: { catalogWorkKey: "/works/OL999W" } },
    );

    await expect(
      context.db.books.updateOne(
        { _id: "the-secret-garden" },
        { $set: { catalogWorkKey: "/works/OL999W" } },
      ),
    ).rejects.toMatchObject({ code: 11000 });
  });
});
