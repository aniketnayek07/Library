import type { BookCategory } from "@foxglove/shared";
import type { Collection, Db } from "mongodb";
import { MongoClient } from "mongodb";

import { env } from "../config/env.js";
import type {
  BookDocument,
  VideoProgressDocument,
} from "./documents.js";
import { ensureIndexes } from "./indexes.js";
import { seedDatabase } from "./seed.js";

export interface AppDatabase {
  client: MongoClient;
  db: Db;
  books: Collection<BookDocument>;
  videoProgress: Collection<VideoProgressDocument>;
  close(): Promise<void>;
}

export function resolveDatabaseName(input = env.MONGODB_DB) {
  return input.trim();
}

export async function createDatabase(
  uri = env.MONGODB_URI,
  databaseName = env.MONGODB_DB,
): Promise<AppDatabase> {
  const client = new MongoClient(uri, {
    appName: "FoxgloveLibrary",
    serverSelectionTimeoutMS: 10_000,
  });

  await client.connect();
  const db = client.db(resolveDatabaseName(databaseName));

  return {
    client,
    db,
    books: db.collection<BookDocument>("books"),
    videoProgress:
      db.collection<VideoProgressDocument>("video_progress"),
    close: () => client.close(),
  };
}

export async function initializeDatabase(database: AppDatabase) {
  await ensureIndexes(database);
  await seedDatabase(database);
}

export async function checkDatabase(database: AppDatabase) {
  await database.db.command({ ping: 1 });
}

export type { BookCategory };
