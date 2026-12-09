// ============================================================================
// ANNOTATED: server/src/app.ts
// This file builds the Express application.
// ============================================================================

// Import a helper that checks whether a file exists.
import { existsSync } from "node:fs";

// Import Node's path helper.
import path from "node:path";

// Import a helper that converts a module URL into a file path.
import { fileURLToPath } from "node:url";

// Import the CORS middleware.
import cors from "cors";

// Import Express.
import express from "express";

// Import the validated environment settings.
import { env } from "./config/env.js";

// Import the database type.
import type { AppDatabase } from "./database/index.js";

// Import the central error handler.
import { errorHandler } from "./middleware/error-handler.js";

// Import the final 404 handler.
import { notFound } from "./middleware/not-found.js";

// Import the API router factory.
import { createApiRouter } from "./routes/index.js";

// Import the catalogue service factory and its type.
import {
  createCatalogService,
  type CatalogService,
} from "./services/catalog.service.js";

// Calculate the default path to the built frontend.
const DEFAULT_CLIENT_DIST_PATH = fileURLToPath(
  // Resolve ../../client/dist relative to this file.
  new URL("../../client/dist", import.meta.url),
);

// Describe the options createApp accepts.
export interface CreateAppOptions {
  // The connected database object.
  db: AppDatabase;

  // An optional catalogue service, useful in tests.
  catalogService?: CatalogService;

  // An optional path to the built frontend.
  clientDistPath?: string;
}

// Build and return the Express application.
export function createApp({
  // Receive the database.
  db,

  // Receive an optional catalogue service.
  catalogService,

  // Use the default frontend path if none was provided.
  clientDistPath = DEFAULT_CLIENT_DIST_PATH,
}: CreateAppOptions) {
  // Create the Express application.
  const app = express();

  // Split CORS_ORIGIN on commas and clean each entry.
  const allowedOrigins = env.CORS_ORIGIN.split(",")
    // Remove spaces around each origin.
    .map((origin) => origin.trim())
    // Remove empty entries.
    .filter(Boolean);

  // Use the provided catalogue service, or create the real one.
  const resolvedCatalogService =
    catalogService ?? createCatalogService();

  // Build the path to the built index.html.
  const clientIndexPath = path.join(clientDistPath, "index.html");

  // The frontend can only be served if its build exists.
  const serveClient = existsSync(clientIndexPath);

  // Remove the "X-Powered-By: Express" header.
  app.disable("x-powered-by");

  // Enable Cross-Origin Resource Sharing.
  app.use(
    cors({
      // Allow all origins if "*" is configured, otherwise use the list.
      origin: allowedOrigins.includes("*") ? "*" : allowedOrigins,

      // Allow these HTTP methods.
      methods: ["GET", "POST", "PUT", "OPTIONS"],

      // Allow these request headers.
      allowedHeaders: ["Content-Type", "Accept"],
    }),
  );

  // Parse JSON request bodies up to 16 KB.
  app.use(express.json({ limit: "16kb" }));

  // Mount every API route under /api.
  app.use("/api", createApiRouter(db, resolvedCatalogService));

  // Only serve the frontend if the build exists.
  if (serveClient) {
    // Serve static files from client/dist.
    app.use(
      express.static(clientDistPath, {
        // Ignore dotfiles.
        dotfiles: "ignore",

        // Use index.html for the directory root.
        index: "index.html",
      }),
    );

    // Handle browser routes for the single-page app.
    app.use((req, res, next) => {
      // Only handle GET and HEAD requests.
      if (req.method !== "GET" && req.method !== "HEAD") return next();

      // Never send the SPA for API requests.
      if (req.path === "/api" || req.path.startsWith("/api/")) return next();

      // Check whether the client accepts HTML.
      const acceptsHtml =
        !req.headers.accept || req.headers.accept.includes("text/html");

      // If it does not accept HTML, let another handler respond.
      if (!acceptsHtml) return next();

      // Send the React index.html file.
      res.sendFile(clientIndexPath);
    });
  }

  // Handle requests that reached the end without a response.
  app.use(notFound);

  // Handle all thrown errors.
  app.use(errorHandler);

  // Return the finished Express app.
  return app;
}
