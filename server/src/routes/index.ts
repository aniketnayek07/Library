// ============================================================================
// ANNOTATED: server/src/routes/index.ts
// This file mounts every API sub-router under /api.
// ============================================================================

// Import Express's Router.
import { Router } from "express";

// Import the database type.
import type { AppDatabase } from "../database/index.js";

// Import the catalogue service type.
import type { CatalogService } from "../services/catalog.service.js";

// Import the books router factory.
import { createBooksRouter } from "./books.routes.js";

// Import the catalogue router factory.
import { createCatalogRouter } from "./catalog.routes.js";

// Import the health router factory.
import { createHealthRouter } from "./health.routes.js";

// Import the video router factory.
import { createVideoRouter } from "./video.routes.js";

// Build the main /api router.
export function createApiRouter(
  // The database is passed to routes that need it.
  db: AppDatabase,

  // The catalogue service is passed to book/catalogue routes.
  catalogService: CatalogService,
) {
  // Create a new router.
  const router = Router();

  // Send /api/health requests to the health router.
  router.use("/health", createHealthRouter(db));

  // Send /api/books requests to the books router.
  router.use("/books", createBooksRouter(db, catalogService));

  // Send /api/video requests to the video router.
  router.use("/video", createVideoRouter(db));

  // Send /api/catalog requests to the catalogue router.
  router.use("/catalog", createCatalogRouter(catalogService));

  // Return the configured router.
  return router;
}
