import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import { createDatabase, type AppDatabase } from "../src/database/index.js";
import type { BookDocument } from "../src/database/documents.js";
import { migrateSqliteToMongo } from "../src/migrations/sqlite-to-mongodb.js";
import { getMongoUri } from "./helpers/mongo-test-server.js";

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

const tempDirectories: string[] = [];
const mongoDatabases: string[] = [];

const LEGACY_SCHEMA = `
  CREATE TABLE books (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    category TEXT NOT NULL,
    cover TEXT NOT NULL,
    cover_tint TEXT NOT NULL,
    blurb TEXT NOT NULL,
    catalog_work_key TEXT,
    published_year INTEGER NOT NULL,
    total_pages INTEGER NOT NULL,
    current_page INTEGER NOT NULL,
    is_read INTEGER NOT NULL,
    finished_on TEXT,
    sort_order INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE video_progress (
    id INTEGER PRIMARY KEY,
    playback_time REAL NOT NULL,
    updated_at TEXT NOT NULL
  );
`;

function makeLegacyDatabase(
  books: LegacyBookRow[],
  video?: { playbackTime: number; updatedAt: string },
) {
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), "foxglove-migration-test-"),
  );
  tempDirectories.push(directory);

  const sqlitePath = path.join(directory, "legacy.sqlite");
  const sqlite = new Database(sqlitePath);
  sqlite.exec(LEGACY_SCHEMA);

  const insertBook = sqlite.prepare(`
    INSERT INTO books (
      id, title, author, category, cover, cover_tint, blurb,
      catalog_work_key, published_year, total_pages, current_page,
      is_read, finished_on, sort_order, created_at, updated_at
    ) VALUES (
      @id, @title, @author, @category, @cover, @cover_tint, @blurb,
      @catalog_work_key, @published_year, @total_pages, @current_page,
      @is_read, @finished_on, @sort_order, @created_at, @updated_at
    )
  `);

  for (const book of books) {
    insertBook.run(book);
  }

  if (video) {
    sqlite
      .prepare(
        "INSERT INTO video_progress (id, playback_time, updated_at) VALUES (1, ?, ?)",
      )
      .run(video.playbackTime, video.updatedAt);
  }

  sqlite.close();
  return sqlitePath;
}

function databaseName() {
  const name = `foxglove_migration_test_${randomUUID().replaceAll("-", "")}`;
  mongoDatabases.push(name);
  return name;
}

async function inspectDatabase(name: string): Promise<AppDatabase> {
  return createDatabase(await getMongoUri(), name);
}

afterEach(async () => {
  for (const name of mongoDatabases.splice(0)) {
    const database = await inspectDatabase(name);
    await database.db.dropDatabase();
    await database.close();
  }

  for (const directory of tempDirectories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe("SQLite to MongoDB migration", () => {
  it("migrates multiple books field by field and copies video progress", async () => {
    const books: LegacyBookRow[] = [
      {
        id: "the-hobbit",
        title: "The Hobbit",
        author: "J. R. R. Tolkien",
        category: "fiction",
        cover: "/covers/the-hobbit.svg",
        cover_tint: "#e3e9dc",
        blurb: "A quiet adventure begins at the door.",
        catalog_work_key: null,
        published_year: 1937,
        total_pages: 310,
        current_page: 47,
        is_read: 0,
        finished_on: null,
        sort_order: 1,
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-02T00:00:00.000Z",
      },
      {
        id: "matilda",
        title: "Matilda",
        author: "Roald Dahl",
        category: "fiction",
        cover: "/covers/matilda.svg",
        cover_tint: "#f4e4c0",
        blurb: "A small brilliant reader changes her world.",
        catalog_work_key: "/works/OL123W",
        published_year: 1988,
        total_pages: 240,
        current_page: 240,
        is_read: 1,
        finished_on: "2026-02-03",
        sort_order: 2,
        created_at: "2026-01-03T00:00:00.000Z",
        updated_at: "2026-01-04T00:00:00.000Z",
      },
      {
        id: "the-secret-garden",
        title: "The Secret Garden",
        author: "Frances Hodgson Burnett",
        category: "fiction",
        cover: "/covers/the-secret-garden.svg",
        cover_tint: "#e4e9da",
        blurb: "A hidden garden opens a new world.",
        catalog_work_key: null,
        published_year: 1,
        total_pages: 331,
        current_page: 12,
        is_read: 0,
        finished_on: null,
        sort_order: 3,
        created_at: "2026-01-05T00:00:00.000Z",
        updated_at: "2026-01-06T00:00:00.000Z",
      },
    ];
    const sqlitePath = makeLegacyDatabase(books, {
      playbackTime: 42.5,
      updatedAt: "2026-03-01T00:00:00.000Z",
    });
    const name = databaseName();

    const summary = await migrateSqliteToMongo({
      sqlitePath,
      mongoUri: await getMongoUri(),
      mongoDbName: name,
      seedMissingBooks: false,
    });

    expect(summary).toEqual({
      migratedBooksFromSqlite: 3,
      migratedVideoProgress: true,
      mongodbBooks: 3,
      mongodbVideoProgressDocuments: 1,
      database: name,
    });

    const database = await inspectDatabase(name);
    try {
      const migrated = await database.books
        .find()
        .sort({ sortOrder: 1 })
        .toArray();

      expect(migrated.map((book) => book._id)).toEqual([
        "the-hobbit",
        "matilda",
        "the-secret-garden",
      ]);

      for (const [index, row] of books.entries()) {
        expect(migrated[index]).toEqual({
          _id: row.id,
          title: row.title,
          author: row.author,
          category: row.category,
          cover: row.cover,
          coverTint: row.cover_tint,
          blurb: row.blurb,
          catalogWorkKey: row.catalog_work_key,
          publishedYear:
            row.published_year === 1 ? null : row.published_year,
          totalPages: row.total_pages,
          currentPage: row.current_page,
          isRead: row.is_read === 1,
          finishedOn: row.finished_on,
          sortOrder: row.sort_order,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        });
      }

      const video = await database.videoProgress.findOne({
        _id: "welcome",
      });
      expect(video).toEqual({
        _id: "welcome",
        playbackTime: 42.5,
        updatedAt: "2026-03-01T00:00:00.000Z",
      });
    } finally {
      await database.close();
    }
  });

  it("handles an empty SQLite database and optional seed fallback", async () => {
    const sqlitePath = makeLegacyDatabase([]);
    const name = databaseName();

    const empty = await migrateSqliteToMongo({
      sqlitePath,
      mongoUri: await getMongoUri(),
      mongoDbName: name,
      seedMissingBooks: false,
    });

    expect(empty).toEqual({
      migratedBooksFromSqlite: 0,
      migratedVideoProgress: false,
      mongodbBooks: 0,
      mongodbVideoProgressDocuments: 0,
      database: name,
    });

    const seeded = await migrateSqliteToMongo({
      sqlitePath,
      mongoUri: await getMongoUri(),
      mongoDbName: name,
      seedMissingBooks: true,
    });

    expect(seeded.migratedBooksFromSqlite).toBe(0);
    expect(seeded.mongodbBooks).toBe(6);
  });

  it("is idempotent and preserves unrelated destination records", async () => {
    const books: LegacyBookRow[] = [
      {
        id: "book-a",
        title: "Source Title",
        author: "Source Author",
        category: "fiction",
        cover: "/covers/source.svg",
        cover_tint: "#111111",
        blurb: "Source copy.",
        catalog_work_key: null,
        published_year: 2001,
        total_pages: 100,
        current_page: 25,
        is_read: 0,
        finished_on: null,
        sort_order: 1,
        created_at: "2026-04-01T00:00:00.000Z",
        updated_at: "2026-04-02T00:00:00.000Z",
      },
      {
        id: "book-b",
        title: "Second Title",
        author: "Second Author",
        category: "nonfiction",
        cover: "/covers/second.svg",
        cover_tint: "#222222",
        blurb: "Second copy.",
        catalog_work_key: "/works/OL999W",
        published_year: 1999,
        total_pages: 200,
        current_page: 200,
        is_read: 1,
        finished_on: "2026-04-03",
        sort_order: 2,
        created_at: "2026-04-03T00:00:00.000Z",
        updated_at: "2026-04-04T00:00:00.000Z",
      },
    ];
    const sqlitePath = makeLegacyDatabase(books, {
      playbackTime: 10,
      updatedAt: "2026-04-05T00:00:00.000Z",
    });
    const name = databaseName();
    const database = await inspectDatabase(name);

    try {
      const extra: BookDocument = {
        _id: "destination-extra",
        title: "Destination Extra",
        author: "Destination Author",
        category: "fiction",
        cover: "/covers/extra.svg",
        coverTint: "#333333",
        blurb: "A record that exists only in MongoDB.",
        catalogWorkKey: null,
        publishedYear: 2010,
        totalPages: 50,
        currentPage: 0,
        isRead: false,
        finishedOn: null,
        sortOrder: 99,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };

      await database.books.insertOne(extra);
      await database.books.insertOne({
        ...extra,
        _id: "book-a",
        title: "Old Destination Title",
        currentPage: 0,
        sortOrder: 1,
      });

      const first = await migrateSqliteToMongo({
        sqlitePath,
        mongoUri: await getMongoUri(),
        mongoDbName: name,
        seedMissingBooks: false,
      });
      const afterFirst = await database.books.find().sort({ _id: 1 }).toArray();

      expect(first.mongodbBooks).toBe(3);
      expect(afterFirst.map((book) => book._id).sort()).toEqual([
        "book-a",
        "book-b",
        "destination-extra",
      ]);
      expect(
        afterFirst.find((book) => book._id === "book-a"),
      ).toMatchObject({
        title: "Source Title",
        currentPage: 25,
        updatedAt: "2026-04-02T00:00:00.000Z",
      });
      expect(
        afterFirst.find((book) => book._id === "destination-extra"),
      ).toMatchObject({ title: "Destination Extra" });

      const second = await migrateSqliteToMongo({
        sqlitePath,
        mongoUri: await getMongoUri(),
        mongoDbName: name,
        seedMissingBooks: false,
      });
      const afterSecond = await database.books.find().sort({ _id: 1 }).toArray();

      expect(second.mongodbBooks).toBe(3);
      expect(afterSecond).toEqual(afterFirst);
      expect(
        (await database.videoProgress.find().toArray()).map(
          (video) => video.playbackTime,
        ),
      ).toEqual([10]);
    } finally {
      await database.close();
    }
  });
});
