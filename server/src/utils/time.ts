// ============================================================================
// ANNOTATED: server/src/utils/time.ts
// This file provides date/time helpers.
// ============================================================================

// Return the current date and time as an ISO string.
export function nowIso() {
  // Create a Date for the current moment and convert it to text.
  return new Date().toISOString();
}

// Return only the current calendar date.
export function todayIsoDate() {
  // Take the first 10 characters of the ISO string: YYYY-MM-DD.
  return new Date().toISOString().slice(0, 10);
}
