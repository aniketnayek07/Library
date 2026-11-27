import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

const DEFAULT_CLIENT_DIST_PATH = fileURLToPath(
  new URL("../../client/dist", import.meta.url),
);

export interface CreateAppOptions {
  db: AppDatabase;
  catalogService?: CatalogService;
  clientDistPath?: string;
}

export function createApp({
  db,
  catalogService,
  clientDistPath = DEFAULT_CLIENT_DIST_PATH,
}: CreateAppOptions) {
  const app = express();
  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const resolvedCatalogService = catalogService ?? createCatalogService();
  const clientIndexPath = path.join(clientDistPath, "index.html");
  const serveClient = existsSync(clientIndexPath);

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: allowedOrigins.includes("*") ? "*" : allowedOrigins,
      methods: ["GET", "POST", "PUT", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Accept"],
    }),
  );

  app.use(express.json({ limit: "16kb" }));
  app.use("/api", createApiRouter(db, resolvedCatalogService));

  if (serveClient) {
    app.use(
      express.static(clientDistPath, {
        dotfiles: "ignore",
        index: "index.html",
      }),
    );

    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path === "/api" || req.path.startsWith("/api/")) return next();

      const acceptsHtml =
        !req.headers.accept || req.headers.accept.includes("text/html");
      if (!acceptsHtml) return next();

      res.sendFile(clientIndexPath);
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
