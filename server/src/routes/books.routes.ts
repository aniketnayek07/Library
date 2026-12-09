// ============================================================================
// ANNOTATED: server/src/routes/books.routes.ts
// This file maps book URLs to book controller functions.
// ============================================================================

// Import Express's Router.
import { Router } from "express";

// Import the books controller factory.
import { createBooksController } from "../controllers/books.controller.js";

// Import the database type.
import type { AppDatabase } from "../database/index.js";

// Import the catalogue service type.
import type { CatalogService } from "../services/catalog.service.js";

// Import the add-book service factory.
import { createBookAdditionService } from "../services/book-addition.service.js";

// Import the regular books service factory.
import { createBooksService } from "../services/books.service.js";

// Build the /api/books router.
export function createBooksRouter(
  // The database used by the services.
  db: AppDatabase,

  // The catalogue service used when adding books.
  catalogService: CatalogService,
) {
  // Create a new router.
  const router = Router();

  // Build the controller with both services.
  const controller = createBooksController(
    // The service for listing, reading, status, and progress.
    createBooksService(db),

    // The service for adding books from Open Library.
    createBookAdditionService(db, catalogService),
  );

  // GET /api/books → list every book.
  router.get("/", controller.list);

  // POST /api/books → add a book.
  router.post("/", controller.create);

  // GET /api/books/:id → get one book.
  router.get("/:id", controller.get);

  // PUT /api/books/:id/progress → save page progress.
  router.put("/:id/progress", controller.updateProgress);

  // PUT /api/books/:id → mark read or unread.
  router.put("/:id", controller.updateStatus);

  // Return the configured router.
  return router;
}
