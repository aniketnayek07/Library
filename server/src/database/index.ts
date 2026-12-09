// ============================================================================
// ANNOTATED: server/src/database/index.ts
// This file opens the MongoDB connection and exposes typed collections.
// ============================================================================

// Import the type for a book category.
import type { BookCategory } from "@foxglove/shared";

// Import MongoDB types for a collection and a database.
import type { Collection, Db } from "mongodb";

// Import the MongoDB client class.
import { MongoClient } from "mongodb";

// Import the validated environment settings.
import { env } from "../config/env.js";

// Import the TypeScript shapes for the two collections.
import type {
  BookDocument,
  VideoProgressDocument,
} from "./documents.js";

// Import the function that creates collections and indexes.
import { ensureIndexes } from "./indexes.js";

// Import the function that inserts the six starter books.
import { seedDatabase } from "./seed.js";

// Describe the database object passed around the app.
export interface AppDatabase {
  // The raw MongoDB client.
  client: MongoClient;

  // The selected MongoDB database.
  db: Db;

  // The books collection, typed with BookDocument.
  books: Collection<BookDocument>;

  // The one video progress collection, typed with VideoProgressDocument.
  videoProgress: Collection<VideoProgressDocument>;

  // A function that closes the connection.
  close(): Promise<void>;
}

// Return the database name without extra spaces.
export function resolveDatabaseName(input = env.MONGODB_DB) {
  // Remove spaces from both ends.
  return input.trim();
}

// Open a MongoDB connection and return the typed database object.
export async function createDatabase(
  // The URI defaults to the validated environment value.
  uri = env.MONGODB_URI,

  // The database name defaults to the validated environment value.
  databaseName = env.MONGODB_DB,
): Promise<AppDatabase> {
  // Create a MongoDB client with a friendly app name and a 10-second timeout.
  const client = new MongoClient(uri, {
    // This name appears in MongoDB logs and Atlas metrics.
    appName: "FoxgloveLibrary",

    // Fail within 10 seconds if MongoDB cannot be reached.
    serverSelectionTimeoutMS: 10_000,
  });

  // Actually connect to MongoDB.
  await client.connect();

  // Select the database by name.
  const db = client.db(resolveDatabaseName(databaseName));

  // Return the typed database facade.
  return {
    client,
    db,
    books: db.collection<BookDocument>("books"),
    videoProgress:
      db.collection<VideoProgressDocument>("video_progress"),
    close: () => client.close(),
  };
}

// Prepare the database on every startup.
export async function initializeDatabase(database: AppDatabase) {
  // Create collections and indexes first.
  await ensureIndexes(database);

  // Then insert the starter books if they are missing.
  await seedDatabase(database);
}

// Check that MongoDB is reachable.
export async function checkDatabase(database: AppDatabase) {
  // "ping" is the smallest possible MongoDB command.
  await database.db.command({ ping: 1 });
}

// Re-export the BookCategory type for convenience.
export type { BookCategory };
