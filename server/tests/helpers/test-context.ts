import { randomUUID } from "node:crypto";

import { createApp } from "../../src/app.js";
import {
  createDatabase,
  initializeDatabase,
  type AppDatabase,
} from "../../src/database/index.js";
import { getMongoUri } from "./mongo-test-server.js";

export interface TestContext {
  db: AppDatabase;
  app: ReturnType<typeof createApp>;
  databaseName: string;
}

export interface TestContextOptions {
  databaseName?: string;
}

export async function createTestContext(
  options: TestContextOptions = {},
): Promise<TestContext> {
  const uri = await getMongoUri();
  const databaseName =
    options.databaseName ??
    `foxglove_test_${randomUUID().replaceAll("-", "")}`;

  const db = await createDatabase(uri, databaseName);
  await initializeDatabase(db);

  return {
    db,
    app: createApp({ db }),
    databaseName,
  };
}

export async function closeTestContext(context: TestContext) {
  await context.db.db.dropDatabase();
  await context.db.close();
}
