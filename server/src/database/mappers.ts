// ============================================================================
// ANNOTATED: server/src/database/mappers.ts
// This file converts a MongoDB document into the public API shape.
// ============================================================================

// Import the public Book type from the shared package.
import type { Book } from "@foxglove/shared";

// Import the internal MongoDB document type.
import type { BookDocument } from "./documents.js";

// Convert one database document into one API book.
export function mapBookDocument(book: BookDocument): Book {
  // Return a new object with only the public fields.
  return {
    // MongoDB calls the ID "_id"; the API calls it "id".
    id: book._id,

    // These fields have the same names in both shapes.
    title: book.title,
    author: book.author,
    category: book.category,
    cover: book.cover,
    coverTint: book.coverTint,
    blurb: book.blurb,
    catalogWorkKey: book.catalogWorkKey,
    publishedYear: book.publishedYear,

    // Optional fields become null when missing.
    publishedDate: book.publishedDate ?? null,
    publisher: book.publisher ?? null,
    isbn10: book.isbn10 ?? null,
    isbn13: book.isbn13 ?? null,
    editionKey: book.editionKey ?? null,
    language: book.language ?? null,

    // A missing subjects array becomes an empty array.
    subjects: book.subjects ?? [],

    // Reading state.
    totalPages: book.totalPages,
    currentPage: book.currentPage,
    isRead: book.isRead,
    finishedOn: book.finishedOn,

    // Timestamps.
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
}
