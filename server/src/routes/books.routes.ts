import { Router } from "express";

import { createBooksController } from "../controllers/books.controller.js";
import type { AppDatabase } from "../database/index.js";
import type { CatalogService } from "../services/catalog.service.js";
import { createBookAdditionService } from "../services/book-addition.service.js";
import { createBooksService } from "../services/books.service.js";

export function createBooksRouter(
  db: AppDatabase,
  catalogService: CatalogService,
) {
  const router = Router();
  const controller = createBooksController(
    createBooksService(db),
    createBookAdditionService(db, catalogService),
  );

  router.get("/", controller.list);
  router.post("/", controller.create);
  router.get("/:id", controller.get);
  router.put("/:id/progress", controller.updateProgress);
  router.put("/:id", controller.updateStatus);

  return router;
}
