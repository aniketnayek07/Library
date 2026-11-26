// Legacy SQLite sentinel used only by the one-time MongoDB migration.
export const UNKNOWN_PUBLISHED_YEAR = 1;

export const PLACEHOLDER_COVER = "/covers/placeholder.svg";
export const PLACEHOLDER_COVER_TINT = "#e8e2d6";
export const PLACEHOLDER_DESCRIPTION =
  "No description is available for this work.";

export function normalizeTitleAuthor(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}
