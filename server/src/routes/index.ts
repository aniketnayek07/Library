import { Router } from "express";

import type { AppDatabase } from "../database/index.js";
import type { CatalogService } from "../services/catalog.service.js";
import { createBooksRouter } from "./books.routes.js";
import { createCatalogRouter } from "./catalog.routes.js";
import { createHealthRouter } from "./health.routes.js";
import { createVideoRouter } from "./video.routes.js";

export function createApiRouter(
  db: AppDatabase,
  catalogService: CatalogService,
) {
  const router = Router();

  router.use("/health", createHealthRouter(db));
  router.use("/books", createBooksRouter(db, catalogService));
  router.use("/video", createVideoRouter(db));
  router.use("/catalog", createCatalogRouter(catalogService));

  return router;
}
