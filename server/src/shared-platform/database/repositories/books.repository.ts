import { catalogWorkKeySchema, type PublicBook } from "@foxglove/shared";
import type { Collection, Filter } from "mongodb";

import type { BookDocument } from "../documents.js";
import {
  assertBookId,
  assertContributionId,
  assertPlatformUserId,
} from "../identifiers.js";

export const PUBLIC_BOOK_PROJECTION = {
  _id: 1,
  title: 1,
  author: 1,
  category: 1,
  cover: 1,
  coverTint: 1,
  blurb: 1,
  catalogWorkKey: 1,
  publishedYear: 1,
  totalPages: 1,
  createdAt: 1,
  updatedAt: 1,
} as const;

export interface FindPublishedBooksOptions {
  category?: BookDocument["category"];
  limit?: number;
}

export interface BooksRepository {
  findPublished(options?: FindPublishedBooksOptions): Promise<PublicBook[]>;
  findPublishedById(id: string): Promise<PublicBook | null>;
  findPublishedByCatalogWorkKey(
    catalogWorkKey: string,
  ): Promise<PublicBook | null>;
  findAnyByCatalogWorkKey(
    catalogWorkKey: string,
  ): Promise<BookDocument | null>;
  insertPublished(book: BookDocument): Promise<BookDocument>;
  countPublished(): Promise<number>;
  countAll(): Promise<number>;
}

function toPublicBook(book: BookDocument): PublicBook {
  return {
    id: book._id,
    title: book.title,
    author: book.author,
    category: book.category,
    cover: book.cover,
    coverTint: book.coverTint,
    blurb: book.blurb,
    catalogWorkKey: book.catalogWorkKey,
    publishedYear: book.publishedYear,
    totalPages: book.totalPages,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}

function normalizeLimit(limit: number | undefined): number | undefined {
  if (limit === undefined) return undefined;

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("limit must be an integer between 1 and 100.");
  }

  return limit;
}

export function createBooksRepository(
  collection: Collection<BookDocument>,
): BooksRepository {
  async function findPublished(
    options: FindPublishedBooksOptions = {},
  ): Promise<PublicBook[]> {
    const filter: Filter<BookDocument> = { status: "published" };

    if (options.category) {
      filter.category = options.category;
    }

    const limit = normalizeLimit(options.limit);
    let cursor = collection
      .find(filter, { projection: PUBLIC_BOOK_PROJECTION })
      .sort({ category: 1, sortOrder: 1 });

    if (limit !== undefined) {
      cursor = cursor.limit(limit);
    }

    const books = await cursor.toArray();
    return books.map(toPublicBook);
  }

  async function findPublishedById(id: string): Promise<PublicBook | null> {
    const bookId = assertBookId(id);
    const book = await collection.findOne(
      { _id: bookId, status: "published" },
      { projection: PUBLIC_BOOK_PROJECTION },
    );

    return book ? toPublicBook(book) : null;
  }

  async function findPublishedByCatalogWorkKey(
    catalogWorkKey: string,
  ): Promise<PublicBook | null> {
    const normalizedKey = catalogWorkKeySchema.parse(catalogWorkKey);
    const book = await collection.findOne(
      {
        catalogWorkKey: `/works/${normalizedKey}`,
        status: "published",
      },
      { projection: PUBLIC_BOOK_PROJECTION },
    );

    return book ? toPublicBook(book) : null;
  }

  async function findAnyByCatalogWorkKey(
    catalogWorkKey: string,
  ): Promise<BookDocument | null> {
    const normalizedKey = catalogWorkKeySchema.parse(catalogWorkKey);

    return collection.findOne({
      catalogWorkKey: `/works/${normalizedKey}`,
    });
  }

  async function insertPublished(book: BookDocument): Promise<BookDocument> {
    assertBookId(book._id);
    assertPlatformUserId(book.createdBy);
    assertContributionId(book.contributionId);

    if (book.status !== "published") {
      throw new Error("Only published books may be inserted into books.");
    }

    await collection.insertOne(book);
    return book;
  }

  async function countPublished(): Promise<number> {
    return collection.countDocuments({ status: "published" });
  }

  async function countAll(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    findPublished,
    findPublishedById,
    findPublishedByCatalogWorkKey,
    findAnyByCatalogWorkKey,
    insertPublished,
    countPublished,
    countAll,
  };
}
