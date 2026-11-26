import { Router } from "express";

import { createVideoController } from "../controllers/video.controller.js";
import type { AppDatabase } from "../database/index.js";
import { createVideoService } from "../services/video.service.js";

export function createVideoRouter(db: AppDatabase) {
  const router = Router();
  const controller = createVideoController(createVideoService(db));

  router.get("/progress", controller.getProgress);
  router.put("/progress", controller.updateProgress);

  return router;
}
