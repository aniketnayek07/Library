import type { SharedDatabaseSetupStatus } from "@foxglove/shared";

import { createSharedPlatformApp } from "./app.js";
import type { AuthConfig } from "./auth/types.js";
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

  const authConfig: AuthConfig = {
    jwtSecret: env.AUTH_JWT_SECRET,
    issuer: env.AUTH_JWT_ISSUER,
    audience: env.AUTH_JWT_AUDIENCE,
    accessTokenTtlSeconds: env.AUTH_ACCESS_TOKEN_TTL,
    refreshIdleTtlSeconds: env.AUTH_REFRESH_IDLE_TTL,
    refreshAbsoluteTtlSeconds: env.AUTH_REFRESH_ABSOLUTE_TTL,
    cookieName: env.AUTH_COOKIE_NAME,
    cookieSecure: env.AUTH_COOKIE_SECURE,
    cookieSameSite: env.AUTH_COOKIE_SAME_SITE,
    allowedOrigins: env.AUTH_ALLOWED_ORIGINS,
  };
  const app = createSharedPlatformApp({
    database,
    authConfig,
    corsOrigin: env.SHARED_CORS_ORIGIN,
  });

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
