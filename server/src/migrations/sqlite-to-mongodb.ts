import fs from "node:fs";

import Database from "better-sqlite3";

import {
  VIDEO_PROGRESS_ID,
  type BookDocument,
} from "../database/documents.js";
import { createDatabase } from "../database/index.js";
import { ensureIndexes } from "../database/indexes.js";
import { seedDatabase } from "../database/seed.js";
import { UNKNOWN_PUBLISHED_YEAR } from "../utils/book-metadata.js";

interface LegacyBookRow {
  id: string;
  title: string;
  author: string;
  category: "fiction" | "nonfiction";
  cover: string;
  cover_tint: string;
  blurb: string;
  catalog_work_key: string | null;
  published_year: number;
  total_pages: number;
  current_page: number;
  is_read: 0 | 1;
  finished_on: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface LegacyVideoRow {
  playback_time: number;
  updated_at: string;
}

export interface SqliteMigrationOptions {
  sqlitePath: string;
  mongoUri: string;
  mongoDbName: string;
  seedMissingBooks?: boolean;
}

export interface SqliteMigrationSummary {
  migratedBooksFromSqlite: number;
  migratedVideoProgress: boolean;
  mongodbBooks: number;
  mongodbVideoProgressDocuments: number;
  database: string;
}

function tableExists(db: Database.Database, table: string) {
  return Boolean(
    db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
      )
      .get(table),
  );
}

export async function migrateSqliteToMongo({
  sqlitePath,
  mongoUri,
  mongoDbName,
  seedMissingBooks = true,
}: SqliteMigrationOptions): Promise<SqliteMigrationSummary> {
  if (!fs.existsSync(sqlitePath)) {
    throw new Error(`SQLite database not found at ${sqlitePath}`);
  }

  const mongo = await createDatabase(mongoUri, mongoDbName);
  const sqlite = new Database(sqlitePath, {
    readonly: true,
    fileMustExist: true,
  });

  try {
    if (!tableExists(sqlite, "books")) {
      throw new Error("The legacy SQLite database has no books table.");
    }

    await ensureIndexes(mongo);

    const rows = sqlite
      .prepare("SELECT * FROM books ORDER BY sort_order ASC")
      .all() as LegacyBookRow[];

    if (rows.length > 0) {
      await mongo.books.bulkWrite(
        rows.map((row) => {
          const book: BookDocument = {
            _id: row.id,
            title: row.title,
            author: row.author,
            category: row.category,
            cover: row.cover,
            coverTint: row.cover_tint,
            blurb: row.blurb,
            catalogWorkKey: row.catalog_work_key,
            publishedYear:
              row.published_year === UNKNOWN_PUBLISHED_YEAR
                ? null
                : row.published_year,
            totalPages: row.total_pages,
            currentPage: row.current_page,
            isRead: row.is_read === 1,
            finishedOn: row.finished_on,
            sortOrder: row.sort_order,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          };

          return {
            replaceOne: {
              filter: { _id: row.id },
              replacement: book,
              upsert: true,
            },
          };
        }),
        { ordered: true },
      );
    }

    let migratedVideoProgress = false;

    if (tableExists(sqlite, "video_progress")) {
      const video = sqlite
        .prepare(
          "SELECT playback_time, updated_at FROM video_progress WHERE id = 1",
        )
        .get() as LegacyVideoRow | undefined;

      if (video) {
        await mongo.videoProgress.updateOne(
          { _id: VIDEO_PROGRESS_ID },
          {
            $set: {
              playbackTime: video.playback_time,
              updatedAt: video.updated_at,
            },
          },
          { upsert: true },
        );
        migratedVideoProgress = true;
      }
    }

    if (seedMissingBooks) {
      await seedDatabase(mongo);
    }

    const [mongodbBooks, mongodbVideoProgressDocuments] = await Promise.all([
      mongo.books.countDocuments(),
      mongo.videoProgress.countDocuments(),
    ]);

    return {
      migratedBooksFromSqlite: rows.length,
      migratedVideoProgress,
      mongodbBooks,
      mongodbVideoProgressDocuments,
      database: mongo.db.databaseName,
    };
  } finally {
    sqlite.close();
    await mongo.close();
  }
}
