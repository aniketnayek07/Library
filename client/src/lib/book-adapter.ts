import type { Book as ApiBook } from "@foxglove/shared";

import type { Book, ReadingLog } from "@/types/reading";

/**
 * Adapts the backend book contract to the view model the existing editorial UI
 * was designed around. This keeps the visual components stable while the API
 * remains the source of truth.
 */
export function toUiBook(book: ApiBook): Book {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    category: book.category,
    pages: book.totalPages,
    published: book.publishedYear ? String(book.publishedYear) : "Unknown",
    cover: book.cover,
    coverTint: book.coverTint,
    blurb: book.blurb,
    catalogWorkKey: book.catalogWorkKey,
    isbn10: book.isbn10 ?? null,
    isbn13: book.isbn13 ?? null,
    editionKey: book.editionKey ?? null,
  };
}

export function toUiBooks(books: readonly ApiBook[]): Book[] {
  return books.map(toUiBook);
}

export function toReadingLog(books: readonly ApiBook[]): ReadingLog {
  return Object.fromEntries(
    books.map((book) => [
      book.id,
      {
        page: book.currentPage,
        finishedOn: book.finishedOn,
      },
    ]),
  );
}
