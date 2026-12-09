// ============================================================================
// ANNOTATED: server/src/services/book-addition.service.ts
// This file adds a book from Open Library without creating duplicates.
// ============================================================================

// Import a function that creates unique IDs.
import { randomUUID } from "node:crypto";

// Import shared constants and types.
import {
  BOOK_ALREADY_EXISTS_CODE,
  type AddBookRequest,
  type Book,
} from "@foxglove/shared";

// Import MongoDB's error class so we can inspect duplicate-key errors.
import { MongoServerError } from "mongodb";

// Import the database document type.
import type { BookDocument } from "../database/documents.js";

// Import the database type.
import type { AppDatabase } from "../database/index.js";

// Import the document-to-API mapper.
import { mapBookDocument } from "../database/mappers.js";

// Import the API error class.
import { ApiError } from "../utils/api-error.js";

// Import placeholder values and the title/author normalizer.
import {
  PLACEHOLDER_COVER,
  PLACEHOLDER_COVER_TINT,
  PLACEHOLDER_DESCRIPTION,
  normalizeTitleAuthor,
} from "../utils/book-metadata.js";

// Import the timestamp helper.
import { nowIso } from "../utils/time.js";

// Import the catalogue service type.
import type { CatalogService } from "./catalog.service.js";

// Try the insert up to three times if the shelf position collides.
const SORT_ORDER_RETRY_ATTEMPTS = 3;

// Build a friendly duplicate-book error.
function duplicateError() {
  // 409 Conflict means the book already exists.
  return new ApiError(
    409,
    BOOK_ALREADY_EXISTS_CODE,
    "This book is already in the library.",
  );
}

// Check whether an error is a MongoDB duplicate-key error.
function isDuplicateKeyError(error: unknown, field?: string) {
  // It must be a MongoDB server error with code 11000.
  if (!(error instanceof MongoServerError) || error.code !== 11000) {
    return false;
  }

  // If no field was requested, any duplicate counts.
  if (!field) return true;

  // Otherwise check that the duplicate was on the requested field.
  return Boolean(error.keyPattern && field in error.keyPattern);
}

// Build the add-book service.
export function createBookAdditionService(
  database: AppDatabase,
  catalogService: CatalogService,
) {
  // Find the next shelf position for a category.
  async function nextSortOrder(category: BookDocument["category"]) {
    // Run both queries at the same time.
    const [lastInCategory, lastOverall] = await Promise.all([
      // Find the highest position in this category.
      database.books
        .find({ category })
        .sort({ sortOrder: -1 })
        .limit(1)
        .next(),

      // Find the highest position in the whole library.
      database.books
        .find()
        .sort({ sortOrder: -1 })
        .limit(1)
        .next(),
    ]);

    // If the category has books, place the new one after them.
    if (lastInCategory) return lastInCategory.sortOrder + 1;

    // Otherwise place it after the last book overall, or start at 1.
    return lastOverall ? lastOverall.sortOrder + 1 : 1;
  }

  // Move later books one position to the right to make room.
  async function shiftLaterBooks(sortOrder: number) {
    // Find every book at or after the new position, highest first.
    const laterBooks = await database.books
      .find({ sortOrder: { $gte: sortOrder } })
      .sort({ sortOrder: -1 })
      .toArray();

    // If there are no later books, there is nothing to shift.
    if (laterBooks.length === 0) return;

    // Update all later books in one batch.
    await database.books.bulkWrite(
      // Turn each book into an increment operation.
      laterBooks.map((book) => ({
        updateOne: {
          // Find the book by ID.
          filter: { _id: book._id },

          // Add one to its sortOrder.
          update: { $inc: { sortOrder: 1 } },
        },
      })),

      // Run the updates in the provided order (highest first).
      { ordered: true },
    );
  }

  // Add one book to the library.
  async function addBook(input: AddBookRequest): Promise<Book> {
    // Build the full Open Library work key.
    const catalogWorkKey = `/works/${input.workKey}`;

    // Fast duplicate check before calling Open Library.
    if (
      await database.books.findOne(
        // Look for the work key.
        { catalogWorkKey },

        // Return only the ID to keep the query small.
        { projection: { _id: 1 } },
      )
    ) {
      // The book is already in the library.
      throw duplicateError();
    }

    // Fetch the work and its best edition metadata.
    const work = await catalogService.getWork(input.workKey, {
      // Pass the optional ISBN hint.
      isbn: input.isbn ?? null,

      // Pass the optional edition key hint.
      editionKey: input.editionKey ?? null,
    });

    // Use the edition page count, or null if unavailable.
    const totalPages = work.pageCount ?? null;

    // Check for an existing book with the same identity.
    const identityMatch = await database.books
      .find(
        {
          $or: [
            // Same Open Library work.
            { catalogWorkKey },

            // Same ISBN-13, if available.
            ...(work.isbn13 ? [{ isbn13: work.isbn13 }] : []),

            // Same ISBN-10, if available.
            ...(work.isbn10 ? [{ isbn10: work.isbn10 }] : []),

            // Same edition key, if available.
            ...(work.editionKey ? [{ editionKey: work.editionKey }] : []),
          ],
        },

        // Return only the ID.
        { projection: { _id: 1 } },
      )
      .limit(1)
      .next();

    // If any identity matched, reject the duplicate.
    if (identityMatch) throw duplicateError();

    // Trim the title.
    const title = work.title.trim();

    // Join authors, or use a fallback.
    const author =
      work.authors.length > 0
        ? work.authors.join(", ")
        : "Unknown author";

    // Use the Open Library cover or the local placeholder.
    const cover = work.coverUrl ?? PLACEHOLDER_COVER;

    // Use the description or the placeholder.
    const blurb = work.description?.trim() || PLACEHOLDER_DESCRIPTION;

    // Create a unique ID for the new book.
    const id = `lib-${randomUUID()}`;

    // Normalize the title for duplicate comparison.
    const normalizedTitle = normalizeTitleAuthor(title);

    // Normalize the author for duplicate comparison.
    const normalizedAuthor = normalizeTitleAuthor(author);

    // Read existing titles and authors.
    const existingBooks = await database.books
      .find({}, { projection: { title: 1, author: 1 } })
      .toArray();

    // Check whether the same title and author already exist.
    const duplicateByTitleAuthor = existingBooks.some(
      (existing) =>
        normalizeTitleAuthor(existing.title) === normalizedTitle &&
        normalizeTitleAuthor(existing.author) === normalizedAuthor,
    );

    // If so, reject the duplicate.
    if (duplicateByTitleAuthor) throw duplicateError();

    // Store the last sortOrder collision error.
    let lastError: unknown = null;

    // Try the insert up to three times.
    for (
      let attempt = 0;
      attempt < SORT_ORDER_RETRY_ATTEMPTS;
      attempt += 1
    ) {
      // Get the current time.
      const timestamp = nowIso();

      // Find the next shelf position.
      const sortOrder = await nextSortOrder(input.category);

      // Make room by shifting later books.
      await shiftLaterBooks(sortOrder);

      // Build the complete database document.
      const book: BookDocument = {
        // Use the generated ID.
        _id: id,

        // Copy the cleaned metadata.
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

        // New books start at page 0 and unread.
        totalPages,
        currentPage: 0,
        isRead: false,
        finishedOn: null,

        // Shelf position and timestamps.
        sortOrder,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      // Try to insert the document.
      try {
        // Insert it into MongoDB.
        await database.books.insertOne(book);

        // Return the public API shape.
        return mapBookDocument(book);
      } catch (error) {
        // If the work key was inserted by another request, report a duplicate.
        if (isDuplicateKeyError(error, "catalogWorkKey")) {
          throw duplicateError();
        }

        // If the shelf position was taken, retry with a new position.
        if (isDuplicateKeyError(error, "sortOrder")) {
          lastError = error;
          continue;
        }

        // Any other error is unexpected.
        throw error;
      }
    }

    // If every attempt failed, throw the last error or a generic one.
    throw lastError ?? new Error("Could not insert the catalogue book.");
  }

  // Expose the service function.
  return { addBook };
}

// Create a TypeScript type for the service.
export type BookAdditionService = ReturnType<
  typeof createBookAdditionService
>;
