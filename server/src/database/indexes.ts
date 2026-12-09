// ============================================================================
// ANNOTATED: server/src/database/indexes.ts
// This file creates the collections and the database indexes.
// ============================================================================

// Import the AppDatabase type.
import type { AppDatabase } from "./index.js";

// Make sure the required collections exist.
async function ensureCollections(database: AppDatabase) {
  // Ask MongoDB for the names of all existing collections.
  const existing = new Set(
    (
      // List collections, asking for names only.
      await database.db
        .listCollections({}, { nameOnly: true })
        .toArray()
    )
      // Convert each collection object into just its name.
      .map((collection) => collection.name),
  );

  // These are the two collections the app needs.
  for (const name of ["books", "video_progress"]) {
    // If the collection already exists, skip it.
    if (existing.has(name)) continue;

    // Try to create the missing collection.
    try {
      // Create the collection in MongoDB.
      await database.db.createCollection(name);
    } catch (error) {
      // Read MongoDB's numeric error code.
      const code = (error as { code?: number }).code;

      // Code 48 means "collection already exists" (a startup race).
      if (code !== 48) throw error;
    }
  }
}

// Create all required indexes.
export async function ensureIndexes(database: AppDatabase) {
  // First make sure the collections exist.
  await ensureCollections(database);

  // Create the three indexes at the same time.
  await Promise.all([
    // Every book must have a unique shelf position.
    database.books.createIndex(
      // Ascending order on sortOrder.
      { sortOrder: 1 },

      // Name the index and require unique values.
      { name: "uniq_books_sort_order", unique: true },
    ),

    // Speed up queries for one category in shelf order.
    database.books.createIndex(
      // Index category first, then sortOrder.
      { category: 1, sortOrder: 1 },

      // Give the index a readable name.
      { name: "idx_books_category_sort" },
    ),

    // Prevent the same Open Library work from being added twice.
    database.books.createIndex(
      // Index the catalogue work key.
      { catalogWorkKey: 1 },

      // Only index real string values, so many seed books may have null.
      {
        name: "uniq_books_catalog_work_key",
        unique: true,
        partialFilterExpression: { catalogWorkKey: { $type: "string" } },
      },
    ),
  ]);
}
