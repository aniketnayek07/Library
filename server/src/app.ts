import cors from "cors";
import express from "express";

import { env } from "./config/env.js";
import type { AppDatabase } from "./database/index.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { createApiRouter } from "./routes/index.js";
import {
  createCatalogService,
  type CatalogService,
} from "./services/catalog.service.js";

export interface CreateAppOptions {
  db: AppDatabase;
  catalogService?: CatalogService;
}

export function createApp({ db, catalogService }: CreateAppOptions) {
  const app = express();
  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const resolvedCatalogService = catalogService ?? createCatalogService();

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: allowedOrigins.includes("*")
        ? "*"
        : allowedOrigins.length === 1
          ? allowedOrigins[0]
          : allowedOrigins,
      methods: ["GET", "POST", "PUT", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Accept"],
    }),
  );

  app.use(express.json({ limit: "16kb" }));
  app.use("/api", createApiRouter(db, resolvedCatalogService));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
