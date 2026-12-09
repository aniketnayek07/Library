// ============================================================================
// ANNOTATED: server/src/routes/video.routes.ts
// This file defines the two video endpoints.
// ============================================================================

// Import Express's Router.
import { Router } from "express";

// Import the video controller factory.
import { createVideoController } from "../controllers/video.controller.js";

// Import the database type.
import type { AppDatabase } from "../database/index.js";

// Import the video service factory.
import { createVideoService } from "../services/video.service.js";

// Build the /api/video router.
export function createVideoRouter(db: AppDatabase) {
  // Create a new router.
  const router = Router();

  // Build the service and pass it to the controller.
  const controller = createVideoController(createVideoService(db));

  // GET /api/video/progress → read the saved video position.
  router.get("/progress", controller.getProgress);

  // PUT /api/video/progress → save a new video position.
  router.put("/progress", controller.updateProgress);

  // Return the configured router.
  return router;
}
