import { randomUUID } from "node:crypto";

import {
  BOOK_ALREADY_EXISTS_CODE,
  type AddBookRequest,
  type Book,
} from "@foxglove/shared";
import { MongoServerError } from "mongodb";

import type {
  BookDocument,
} from "../database/documents.js";
import type { AppDatabase } from "../database/index.js";
import { mapBookDocument } from "../database/mappers.js";
import { ApiError } from "../utils/api-error.js";
import {
  PLACEHOLDER_COVER,
  PLACEHOLDER_COVER_TINT,
  PLACEHOLDER_DESCRIPTION,
  normalizeTitleAuthor,
} from "../utils/book-metadata.js";
import { nowIso } from "../utils/time.js";
import type { CatalogService } from "./catalog.service.js";

const SORT_ORDER_RETRY_ATTEMPTS = 3;

function duplicateError() {
  return new ApiError(
    409,
    BOOK_ALREADY_EXISTS_CODE,
    "This book is already in the library.",
  );
}

function isDuplicateKeyError(error: unknown, field?: string) {
  if (!(error instanceof MongoServerError) || error.code !== 11000) {
    return false;
  }

  if (!field) return true;
  return Boolean(error.keyPattern && field in error.keyPattern);
}

export function createBookAdditionService(
  database: AppDatabase,
  catalogService: CatalogService,
) {
  async function nextSortOrder(category: BookDocument["category"]) {
    const [lastInCategory, lastOverall] = await Promise.all([
      database.books
        .find({ category })
        .sort({ sortOrder: -1 })
        .limit(1)
        .next(),
      database.books.find().sort({ sortOrder: -1 }).limit(1).next(),
    ]);

    if (lastInCategory) return lastInCategory.sortOrder + 1;
    return lastOverall ? lastOverall.sortOrder + 1 : 1;
  }

  async function shiftLaterBooks(sortOrder: number) {
    const laterBooks = await database.books
      .find({ sortOrder: { $gte: sortOrder } })
      .sort({ sortOrder: -1 })
      .toArray();

    if (laterBooks.length === 0) return;

    await database.books.bulkWrite(
      laterBooks.map((book) => ({
        updateOne: {
          filter: { _id: book._id },
          update: { $inc: { sortOrder: 1 } },
        },
      })),
      { ordered: true },
    );
  }

  async function addBook(input: AddBookRequest): Promise<Book> {
    const catalogWorkKey = `/works/${input.workKey}`;

    // Fast duplicate check before spending an external catalogue request.
    if (
      await database.books.findOne(
        { catalogWorkKey },
        { projection: { _id: 1 } },
      )
    ) {
      throw duplicateError();
    }

    const work = await catalogService.getWork(input.workKey, {
      isbn: input.isbn ?? null,
      editionKey: input.editionKey ?? null,
    });
    const totalPages = work.pageCount ?? null;

    const identityMatch = await database.books
      .find(
        {
          $or: [
            { catalogWorkKey },
            ...(work.isbn13 ? [{ isbn13: work.isbn13 }] : []),
            ...(work.isbn10 ? [{ isbn10: work.isbn10 }] : []),
            ...(work.editionKey ? [{ editionKey: work.editionKey }] : []),
          ],
        },
        { projection: { _id: 1 } },
      )
      .limit(1)
      .next();

    if (identityMatch) throw duplicateError();

    const title = work.title.trim();
    const author =
      work.authors.length > 0
        ? work.authors.join(", ")
        : "Unknown author";
    const cover = work.coverUrl ?? PLACEHOLDER_COVER;
    const blurb = work.description?.trim() || PLACEHOLDER_DESCRIPTION;
    const id = `lib-${randomUUID()}`;
    const normalizedTitle = normalizeTitleAuthor(title);
    const normalizedAuthor = normalizeTitleAuthor(author);

    const existingBooks = await database.books
      .find({}, { projection: { title: 1, author: 1 } })
      .toArray();

    const duplicateByTitleAuthor = existingBooks.some(
      (existing) =>
        normalizeTitleAuthor(existing.title) === normalizedTitle &&
        normalizeTitleAuthor(existing.author) === normalizedAuthor,
    );

    if (duplicateByTitleAuthor) throw duplicateError();

    let lastError: unknown = null;

    for (
      let attempt = 0;
      attempt < SORT_ORDER_RETRY_ATTEMPTS;
      attempt += 1
    ) {
      const timestamp = nowIso();
      const sortOrder = await nextSortOrder(input.category);

      await shiftLaterBooks(sortOrder);

      const book: BookDocument = {
        _id: id,
        title,
        author,
        category: input.category,
        cover,
        coverTint: PLACEHOLDER_COVER_TINT,
        blurb,
        catalogWorkKey,
        publishedYear: work.publicationYear,
        publishedDate: work.publishedDate ?? null,
        publisher: work.publisher ?? null,
        isbn10: work.isbn10 ?? null,
        isbn13: work.isbn13 ?? null,
        editionKey: work.editionKey ?? null,
        language: work.language ?? null,
        subjects: work.subjects,
        totalPages,
        currentPage: 0,
        isRead: false,
        finishedOn: null,
        sortOrder,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      try {
        await database.books.insertOne(book);
        return mapBookDocument(book);
      } catch (error) {
        if (isDuplicateKeyError(error, "catalogWorkKey")) {
          throw duplicateError();
        }

        if (isDuplicateKeyError(error, "sortOrder")) {
          lastError = error;
          continue;
        }

        throw error;
      }
    }

    throw lastError ?? new Error("Could not insert the catalogue book.");
  }

  return { addBook };
}

export type BookAdditionService = ReturnType<
  typeof createBookAdditionService
>;
