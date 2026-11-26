import type { SharedDatabaseSetupStatus } from "@foxglove/shared";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";

import { loadSharedEnv } from "./config/env.js";
import {
  createSharedPlatformDatabase,
  pingSharedDatabase,
  type SharedPlatformDatabase,
} from "./database/collections.js";
import { verifySharedDatabase } from "./database/setup/verify-shared-database.js";

export async function validateSharedPlatformStartup(
  database: Pick<SharedPlatformDatabase, "db" | "databaseName">,
): Promise<SharedDatabaseSetupStatus> {
  await pingSharedDatabase(database);
  return verifySharedDatabase(database);
}

export function createSharedPlatformApp(
  database: Pick<SharedPlatformDatabase, "db" | "databaseName">,
) {
  const app = express();

  app.disable("x-powered-by");

  app.get("/api/health", async (_req, res) => {
    try {
      await pingSharedDatabase(database);
      res.json({
        data: {
          status: "ok",
          database: "connected",
          mode: "shared",
          setup: "complete",
        },
      });
    } catch {
      res.status(503).json({
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "The shared library database is unavailable.",
        },
      });
    }
  });

  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: `Route ${req.method} ${req.originalUrl} was not found.`,
      },
    });
  });

  app.use(
    (
      error: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      if (res.headersSent) return;

      console.error("Unhandled shared-platform error:", error);
      res.status(500).json({
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected server error occurred.",
        },
      });
    },
  );

  return app;
}

export async function startSharedPlatform(): Promise<void> {
  const env = loadSharedEnv();
  const database = await createSharedPlatformDatabase(
    env.SHARED_MONGODB_URI,
    env.SHARED_MONGODB_DB,
  );

  let report: SharedDatabaseSetupStatus;

  try {
    report = await validateSharedPlatformStartup(database);
  } catch (error) {
    await database.close();
    throw error;
  }

  const app = createSharedPlatformApp(database);
  const server = app.listen(env.SHARED_PORT, () => {
    console.log(
      `Foxglove shared platform API listening on http://localhost:${env.SHARED_PORT}`,
    );
    console.log(`MongoDB database: ${database.databaseName}`);
    console.log(`Shared catalogue books: ${report.counts.books}`);
  });

  let shuttingDown = false;

  async function shutdown(signal: NodeJS.Signals) {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`Received ${signal}. Closing the shared platform server...`);

    server.close(async (error) => {
      await database.close();

      if (error) {
        console.error("Error while closing the HTTP server:", error);
        process.exit(1);
      }

      process.exit(0);
    });
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
