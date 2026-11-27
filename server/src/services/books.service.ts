import type { Book } from "@foxglove/shared";

import type { AppDatabase } from "../database/index.js";
import { mapBookDocument } from "../database/mappers.js";
import { ApiError } from "../utils/api-error.js";
import { nowIso, todayIsoDate } from "../utils/time.js";

export function createBooksService(database: AppDatabase) {
  async function listBooks(): Promise<Book[]> {
    const books = await database.books
      .find()
      .sort({ sortOrder: 1 })
      .toArray();

    return books.map(mapBookDocument);
  }

  async function getBook(id: string): Promise<Book | null> {
    const book = await database.books.findOne({ _id: id });
    return book ? mapBookDocument(book) : null;
  }

  async function setReadStatus(
    id: string,
    isRead: boolean,
  ): Promise<Book | null> {
    const book = await database.books.findOne({ _id: id });
    if (!book) return null;

    if (isRead) {
      if (book.totalPages === null) {
        throw new ApiError(
          422,
          "PAGE_COUNT_UNAVAILABLE",
          "This book has no verified page count, so it cannot be marked as finished.",
        );
      }

      const totalPages = book.totalPages;
      const alreadyRead =
        book.isRead &&
        book.currentPage === totalPages &&
        book.finishedOn !== null;

      if (alreadyRead) return mapBookDocument(book);
    } else {
      const alreadyUnread =
        !book.isRead && book.currentPage === 0 && book.finishedOn === null;

      if (alreadyUnread) return mapBookDocument(book);
    }

    const updated = await database.books.findOneAndUpdate(
      { _id: id },
      {
        $set: isRead
          ? {
              currentPage: book.totalPages as number,
              isRead: true,
              finishedOn: book.finishedOn ?? todayIsoDate(),
              updatedAt: nowIso(),
            }
          : {
              currentPage: 0,
              isRead: false,
              finishedOn: null,
              updatedAt: nowIso(),
            },
      },
      { returnDocument: "after" },
    );

    return updated ? mapBookDocument(updated) : null;
  }

  async function updateProgress(
    id: string,
    page: number,
  ): Promise<Book | null> {
    const book = await database.books.findOne({ _id: id });
    if (!book) return null;

    if (book.totalPages === null) {
      throw new ApiError(
        422,
        "PAGE_COUNT_UNAVAILABLE",
        "This book has no verified page count, so reading progress cannot be recorded for it.",
      );
    }

    if (page > book.totalPages) {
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

    const nextIsRead = page === book.totalPages;
    const unchanged = book.currentPage === page && book.isRead === nextIsRead;

    if (unchanged) return mapBookDocument(book);

    const finishedOn = nextIsRead
      ? (book.finishedOn ?? todayIsoDate())
      : null;

    const updated = await database.books.findOneAndUpdate(
      { _id: id },
      {
        $set: {
          currentPage: page,
          isRead: nextIsRead,
          finishedOn,
          updatedAt: nowIso(),
        },
      },
      { returnDocument: "after" },
    );

    return updated ? mapBookDocument(updated) : null;
  }

  return {
    listBooks,
    getBook,
    setReadStatus,
    updateProgress,
  };
}

export type BooksService = ReturnType<typeof createBooksService>;
