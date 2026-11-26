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
    totalPages: book.totalPages,
    currentPage: book.currentPage,
    isRead: book.isRead,
    finishedOn: book.finishedOn,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}
