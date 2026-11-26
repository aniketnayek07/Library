import { Router } from "express";

import type { HealthResponse } from "@foxglove/shared";

import {
  checkDatabase,
  type AppDatabase,
} from "../database/index.js";
import { ApiError } from "../utils/api-error.js";

export function createHealthRouter(db: AppDatabase) {
  const router = Router();

  router.get("/", async (_req, res) => {
    try {
      await checkDatabase(db);
    } catch {
      throw new ApiError(
        503,
        "DATABASE_UNAVAILABLE",
        "The library database is unavailable.",
      );
    }

    const payload: HealthResponse = {
      data: {
        status: "ok",
        database: "connected",
      },
    };

    res.json(payload);
  });

  return router;
}
