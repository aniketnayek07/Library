import type { AppDatabase } from "./index.js";

async function ensureCollections(database: AppDatabase) {
  const existing = new Set(
    (
      await database.db
        .listCollections({}, { nameOnly: true })
        .toArray()
    ).map((collection) => collection.name),
  );

  for (const name of ["books", "video_progress"]) {
    if (existing.has(name)) continue;

    try {
      await database.db.createCollection(name);
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code !== 48) throw error;
    }
  }
}

export async function ensureIndexes(database: AppDatabase) {
  await ensureCollections(database);

  await Promise.all([
    database.books.createIndex(
      { sortOrder: 1 },
      { name: "uniq_books_sort_order", unique: true },
    ),
    database.books.createIndex(
      { category: 1, sortOrder: 1 },
      { name: "idx_books_category_sort" },
    ),
    database.books.createIndex(
      { catalogWorkKey: 1 },
      {
        name: "uniq_books_catalog_work_key",
        unique: true,
        partialFilterExpression: { catalogWorkKey: { $type: "string" } },
      },
    ),
  ]);
}
