import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import type {
  ApiErrorDetail,
  ApiErrorResponse,
} from "@foxglove/shared";

import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

function zodDetails(error: ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    const payload: ApiErrorResponse = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined
          ? {}
          : { details: error.details }),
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

  const parseError = error as {
    type?: string;
    status?: number;
  };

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

  if (env.NODE_ENV !== "test") {
    console.error("Unhandled API error:", error);
  }

  const payload: ApiErrorResponse = {
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected server error occurred.",
    },
  };

  res.status(500).json(payload);
};
