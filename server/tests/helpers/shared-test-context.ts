import { randomUUID } from "node:crypto";

import {
  createSharedPlatformDatabase,
  type SharedPlatformDatabase,
} from "../../src/shared-platform/database/collections.js";
import { setupSharedDatabase } from "../../src/shared-platform/database/setup/setup-shared-database.js";
import { getMongoUri } from "./mongo-test-server.js";

export interface SharedTestContext {
  db: SharedPlatformDatabase;
  uri: string;
  databaseName: string;
}

export function createSharedTestDatabaseName(): string {
  return `foxglove_shared_test_${randomUUID().replaceAll("-", "")}`;
}

export async function createSharedTestContext(): Promise<SharedTestContext> {
  const uri = await getMongoUri();
  const databaseName = createSharedTestDatabaseName();
  const db = await createSharedPlatformDatabase(uri, databaseName);

  return { db, uri, databaseName };
}

export async function createInitializedSharedTestContext(): Promise<
  SharedTestContext
> {
  const uri = await getMongoUri();
  const databaseName = createSharedTestDatabaseName();

  await setupSharedDatabase({
    uri,
    databaseName,
    confirmRemoteWrite: false,
    allowTestDatabase: true,
  });

  const db = await createSharedPlatformDatabase(uri, databaseName);

  return { db, uri, databaseName };
}

export async function closeSharedTestContext(
  context: SharedTestContext,
): Promise<void> {
  await context.db.db.dropDatabase();
  await context.db.close();
}
