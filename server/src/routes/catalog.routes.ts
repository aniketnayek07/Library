import { Router } from "express";

import { createCatalogController } from "../controllers/catalog.controller.js";
import type { CatalogService } from "../services/catalog.service.js";

export function createCatalogRouter(service: CatalogService) {
  const router = Router();
  const controller = createCatalogController(service);

  router.get("/search", controller.search);
  router.get("/book", controller.missingWorkKey);
  router.get("/book/:key", controller.getWork);

  return router;
}
