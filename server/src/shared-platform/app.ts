import type { ApiErrorResponse } from "@foxglove/shared";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { ZodError } from "zod";

import { ApiError } from "../utils/api-error.js";
import { createAuthService } from "./auth/service.js";
import { createAuthTokenService } from "./auth/tokens.js";
import type { AuthConfig } from "./auth/types.js";
import { createAuthSessionsRepository } from "./database/repositories/auth-sessions.repository.js";
import { createUsersRepository } from "./database/repositories/users.repository.js";
import type { SharedPlatformDatabase } from "./database/collections.js";
import { pingSharedDatabase } from "./database/collections.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createMeRouter } from "./routes/me.routes.js";

export interface CreateSharedPlatformAppOptions {
  database: SharedPlatformDatabase;
  authConfig: AuthConfig;
  corsOrigin: string;
  now?: () => Date;
}

function zodDetails(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    const payload: ApiErrorResponse = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    };
    res.status(error.statusCode).json(payload);
    return;
  }

  if (error instanceof ZodError) {
    const payload: ApiErrorResponse = {
      error: {
        code: "VALIDATION_ERROR",
        message: "The request contains invalid data.",
        details: zodDetails(error),
      },
    };
    res.status(400).json(payload);
    return;
  }

  const parseError = error as { type?: string; status?: number };

  if (
    error instanceof SyntaxError &&
    parseError.type === "entity.parse.failed" &&
    parseError.status === 400
  ) {
    const payload: ApiErrorResponse = {
      error: {
        code: "INVALID_JSON",
        message: "The request body contains invalid JSON.",
      },
    };
    res.status(400).json(payload);
    return;
  }

  if (parseError.type === "entity.too.large" || parseError.status === 413) {
    const payload: ApiErrorResponse = {
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "The request body is too large.",
      },
    };
    res.status(413).json(payload);
    return;
  }

  if (process.env.NODE_ENV !== "test") {
    console.error("Unhandled shared-platform error:", error);
  }

  const payload: ApiErrorResponse = {
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected server error occurred.",
    },
  };
  res.status(500).json(payload);
}

export function createSharedPlatformApp({
  database,
  authConfig,
  corsOrigin,
  now,
}: CreateSharedPlatformAppOptions) {
  const app = express();
  const allowedOrigins = corsOrigin
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const users = createUsersRepository(database.users);
  const sessions = createAuthSessionsRepository(database.authSessions);
  const tokens = createAuthTokenService(authConfig);
  const authService = createAuthService({
    users,
    sessions,
    tokens,
    config: authConfig,
    now,
  });

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Accept",
        "Authorization",
        "X-Foxglove-CSRF",
      ],
    }),
  );
  app.use(express.json({ limit: "16kb" }));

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

  app.use("/api/v1/auth", createAuthRouter(authService, authConfig));
  app.use("/api/v1/me", createMeRouter(tokens, authService));

  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: `Route ${req.method} ${req.originalUrl} was not found.`,
      },
    });
  });

  app.use(errorHandler);

  return app;
}
