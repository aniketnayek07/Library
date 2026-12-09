// ============================================================================
// ANNOTATED: server/src/routes/catalog.routes.ts
// This file defines the Open Library catalogue endpoints.
// ============================================================================

// Import Express's Router.
import { Router } from "express";

// Import the catalogue controller factory.
import { createCatalogController } from "../controllers/catalog.controller.js";

// Import the catalogue service type.
import type { CatalogService } from "../services/catalog.service.js";

// Build the /api/catalog router.
export function createCatalogRouter(service: CatalogService) {
  // Create a new router.
  const router = Router();

  // Build the controller with the service.
  const controller = createCatalogController(service);

  // GET /api/catalog/search?q=... → search Open Library.
  router.get("/search", controller.search);

  // GET /api/catalog/book → return a clear error for a missing work key.
  router.get("/book", controller.missingWorkKey);

  // GET /api/catalog/book/:key → fetch details for one work.
  router.get("/book/:key", controller.getWork);

  // Return the configured router.
  return router;
}
