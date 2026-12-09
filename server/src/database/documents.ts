// ============================================================================
// ANNOTATED: server/src/database/documents.ts
// This file describes exactly what MongoDB stores.
// ============================================================================

// Import the shared book category type.
import type { BookCategory } from "@foxglove/shared";

// Describe one book document inside MongoDB.
export interface BookDocument {
  // MongoDB's primary key. It is a string, not the usual ObjectId.
  _id: string;

  // The book title.
  title: string;

  // The book author or authors.
  author: string;

  // Fiction or nonfiction.
  category: BookCategory;

  // Cover image path or URL.
  cover: string;

  // A hex color used to tint the book spine.
  coverTint: string;

  // Short description shown in the reading dialog.
  blurb: string;

  // Open Library work key, or null for seed books.
  catalogWorkKey: string | null;

  // First publication year, or null if unknown.
  publishedYear: number | null;

  // Exact publication date from the selected edition.
  publishedDate?: string | null;

  // Publisher from the selected edition.
  publisher?: string | null;

  // ISBN-10 from the selected edition.
  isbn10?: string | null;

  // ISBN-13 from the selected edition.
  isbn13?: string | null;

  // Open Library edition key.
  editionKey?: string | null;

  // Language of the selected edition.
  language?: string | null;

  // Subject tags from Open Library.
  subjects?: string[];

  // Total page count, or null when no verified count exists.
  totalPages: number | null;

  // The page the reader is currently on.
  currentPage: number;

  // Whether the reader has finished the book.
  isRead: boolean;

  // The date the book was finished, or null.
  finishedOn: string | null;

  // Position on the shelf. Smaller numbers appear first.
  sortOrder: number;

  // When the document was created.
  createdAt: string;

  // When the document was last changed.
  updatedAt: string;
}

// There is only one video progress document, and its ID is always "welcome".
export const VIDEO_PROGRESS_ID = "welcome" as const;

// Describe the video progress document.
export interface VideoProgressDocument {
  // The fixed ID for the one shared video bookmark.
  _id: typeof VIDEO_PROGRESS_ID;

  // How many seconds have been watched.
  playbackTime: number;

  // When the bookmark was last saved.
  updatedAt: string | null;
}
