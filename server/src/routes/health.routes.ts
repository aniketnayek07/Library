// ============================================================================
// ANNOTATED: server/src/routes/health.routes.ts
// This file defines the health-check endpoint.
// ============================================================================

// Import Express's Router.
import { Router } from "express";

// Import the response type.
import type { HealthResponse } from "@foxglove/shared";

// Import the database checker and its type.
import {
  checkDatabase,
  type AppDatabase,
} from "../database/index.js";

// Import the API error class.
import { ApiError } from "../utils/api-error.js";

// Build the /api/health router.
export function createHealthRouter(db: AppDatabase) {
  // Create a new router.
  const router = Router();

  // GET /api/health
  router.get("/", async (_req, res) => {
    // Try to ping MongoDB.
    try {
      // Ask the database to respond to a tiny ping command.
      await checkDatabase(db);
    } catch {
      // If the ping fails, return a 503 Service Unavailable error.
      throw new ApiError(
        503,
        "DATABASE_UNAVAILABLE",
        "The library database is unavailable.",
      );
    }

    // Build the successful health response.
    const payload: HealthResponse = {
      data: {
        status: "ok",
        database: "connected",
      },
    };

    // Send the JSON response.
    res.json(payload);
  });

  // Return the configured router.
  return router;
}
