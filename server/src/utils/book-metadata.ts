// ============================================================================
// ANNOTATED: server/src/utils/book-metadata.ts
// This file contains small shared values used when adding books.
// ============================================================================

// The old SQLite sentinel year, used only by the migration script.
export const UNKNOWN_PUBLISHED_YEAR = 1;

// The local cover used when Open Library has no cover.
export const PLACEHOLDER_COVER = "/covers/placeholder.svg";

// The neutral cover tint used for catalogue books.
export const PLACEHOLDER_COVER_TINT = "#e8e2d6";

// The description used when Open Library has no description.
export const PLACEHOLDER_DESCRIPTION =
  "No description is available for this work.";

// Normalize a title or author for duplicate comparison.
export function normalizeTitleAuthor(value: string) {
  // Trim, lowercase, and collapse repeated whitespace.
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}
