import { randomUUID } from "node:crypto";

import { createApp } from "../../src/app.js";
import {
  createDatabase,
  initializeDatabase,
  type AppDatabase,
} from "../../src/database/index.js";
import {
  createCatalogService,
  type CatalogServiceOptions,
} from "../../src/services/catalog.service.js";
import type { OpenLibraryClient } from "../../src/services/open-library.client.js";
import { getMongoUri } from "./mongo-test-server.js";

export interface CatalogTestContext {
  db: AppDatabase;
  app: ReturnType<typeof createApp>;
  databaseName: string;
}

export async function createCatalogTestContext(
  client: OpenLibraryClient,
  options: Omit<CatalogServiceOptions, "client"> & {
    databaseName?: string;
  } = {},
): Promise<CatalogTestContext> {
  const { databaseName: requestedDatabaseName, ...serviceOptions } = options;
  const uri = await getMongoUri();
  const databaseName =
    requestedDatabaseName ??
    `foxglove_catalog_test_${randomUUID().replaceAll("-", "")}`;

  const db = await createDatabase(uri, databaseName);
  await initializeDatabase(db);

  const catalogService = createCatalogService({
    client,
    openLibraryBaseUrl: "https://openlibrary.org",
    ...serviceOptions,
  });

  return {
    db,
    app: createApp({ db, catalogService }),
    databaseName,
  };
}

export async function closeCatalogTestContext(
  context: CatalogTestContext,
) {
  await context.db.db.dropDatabase();
  await context.db.close();
}
