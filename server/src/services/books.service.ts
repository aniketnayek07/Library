// ============================================================================
// ANNOTATED: server/src/services/books.service.ts
// This file contains the real reading-progress rules.
// ============================================================================

// Import the public Book type.
import type { Book } from "@foxglove/shared";

// Import the database type.
import type { AppDatabase } from "../database/index.js";

// Import the document-to-API mapper.
import { mapBookDocument } from "../database/mappers.js";

// Import the API error class.
import { ApiError } from "../utils/api-error.js";

// Import the timestamp helpers.
import { nowIso, todayIsoDate } from "../utils/time.js";

// Build the books service.
export function createBooksService(database: AppDatabase) {
  // Return every book in shelf order.
  async function listBooks(): Promise<Book[]> {
    // Ask MongoDB for all books, sorted by sortOrder ascending.
    const books = await database.books
      .find()
      .sort({ sortOrder: 1 })
      .toArray();

    // Convert each database document into the public API shape.
    return books.map(mapBookDocument);
  }

  // Return one book by ID, or null if it does not exist.
  async function getBook(id: string): Promise<Book | null> {
    // Find the document with this ID.
    const book = await database.books.findOne({ _id: id });

    // If found, map it; otherwise return null.
    return book ? mapBookDocument(book) : null;
  }

  // Mark a book as read or unread.
  async function setReadStatus(
    id: string,
    isRead: boolean,
  ): Promise<Book | null> {
    // Find the book first.
    const book = await database.books.findOne({ _id: id });

    // If the book does not exist, return null.
    if (!book) return null;

    // If the caller wants to mark it as read...
    if (isRead) {
      // A finished book must have a verified page count.
      if (book.totalPages === null) {
        // Reject the request with 422 Unprocessable Entity.
        throw new ApiError(
          422,
          "PAGE_COUNT_UNAVAILABLE",
          "This book has no verified page count, so it cannot be marked as finished.",
        );
      }

      // Store the page count in a local variable.
      const totalPages = book.totalPages;

      // Check whether the book is already exactly finished.
      const alreadyRead =
        book.isRead &&
        book.currentPage === totalPages &&
        book.finishedOn !== null;

      // If it is already finished, return it without writing.
      if (alreadyRead) return mapBookDocument(book);
    } else {
      // Check whether the book is already exactly unread.
      const alreadyUnread =
        !book.isRead &&
        book.currentPage === 0 &&
        book.finishedOn === null;

      // If it is already unread, return it without writing.
      if (alreadyUnread) return mapBookDocument(book);
    }

    // Update the book atomically and return the new version.
    const updated = await database.books.findOneAndUpdate(
      // Find the book by ID.
      { _id: id },

      // Set fields depending on whether we are marking read or unread.
      {
        $set: isRead
          ? {
              // Jump to the last page.
              currentPage: book.totalPages as number,

              // Mark it read.
              isRead: true,

              // Keep the old finish date, or use today.
              finishedOn: book.finishedOn ?? todayIsoDate(),

              // Record the update time.
              updatedAt: nowIso(),
            }
          : {
              // Reset to the first page.
              currentPage: 0,

              // Mark it unread.
              isRead: false,

              // Remove the finish date.
              finishedOn: null,

              // Record the update time.
              updatedAt: nowIso(),
            },
      },

      // Return the document after the update.
      { returnDocument: "after" },
    );

    // If the update returned a document, map it; otherwise return null.
    return updated ? mapBookDocument(updated) : null;
  }

  // Save a reader's current page.
  async function updateProgress(
    id: string,
    page: number,
  ): Promise<Book | null> {
    // Find the book first.
    const book = await database.books.findOne({ _id: id });

    // If the book does not exist, return null.
    if (!book) return null;

    // A book without a page count cannot track progress.
    if (book.totalPages === null) {
      // Reject the request with 422.
      throw new ApiError(
        422,
        "PAGE_COUNT_UNAVAILABLE",
        "This book has no verified page count, so reading progress cannot be recorded for it.",
      );
    }

    // The page cannot be beyond the last page.
    if (page > book.totalPages) {
      // Reject the request with 400 Bad Request.
      throw new ApiError(
        400,
        "PAGE_OUT_OF_RANGE",
        `Page must be between 0 and ${book.totalPages}.`,
        [
          {
            path: "page",
            message: `Page must be between 0 and ${book.totalPages}.`,
          },
        ],
      );
    }

    // A book is read exactly when the page equals the last page.
    const nextIsRead = page === book.totalPages;

    // Check whether the write would change anything.
    const unchanged = book.currentPage === page && book.isRead === nextIsRead;

    // If nothing would change, return the book without writing.
    if (unchanged) return mapBookDocument(book);

    // If finished, keep the old finish date or use today.
    // If no longer finished, clear the finish date.
    const finishedOn = nextIsRead
      ? (book.finishedOn ?? todayIsoDate())
      : null;

    // Update the book atomically and return the new version.
    const updated = await database.books.findOneAndUpdate(
      // Find the book by ID.
      { _id: id },

      // Set the new progress fields.
      {
        $set: {
          // Save the new page.
          currentPage: page,

          // Derive the read flag from the page.
          isRead: nextIsRead,

          // Save or clear the finish date.
          finishedOn,

          // Record the update time.
          updatedAt: nowIso(),
        },
      },

      // Return the document after the update.
      { returnDocument: "after" },
    );

    // If the update returned a document, map it; otherwise return null.
    return updated ? mapBookDocument(updated) : null;
  }

  // Expose the service functions to the controller.
  return {
    listBooks,
    getBook,
    setReadStatus,
    updateProgress,
  };
}

// Create a TypeScript type for the service.
export type BooksService = ReturnType<typeof createBooksService>;
