import type { Book } from "@foxglove/shared";

import type { BookDocument } from "./documents.js";

export function mapBookDocument(book: BookDocument): Book {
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
    publishedDate: book.publishedDate ?? null,
    publisher: book.publisher ?? null,
    isbn10: book.isbn10 ?? null,
    isbn13: book.isbn13 ?? null,
    editionKey: book.editionKey ?? null,
    language: book.language ?? null,
    subjects: book.subjects ?? [],
    totalPages: book.totalPages,
    currentPage: book.currentPage,
    isRead: book.isRead,
    finishedOn: book.finishedOn,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}
