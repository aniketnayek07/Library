// ============================================================================
// ANNOTATED: server/src/middleware/error-handler.ts
// This file turns thrown errors into JSON API responses.
// ============================================================================

// Import Express's error-handler type.
import type { ErrorRequestHandler } from "express";

// Import Zod's error type.
import { ZodError } from "zod";

// Import the API error response types.
import type {
  ApiErrorDetail,
  ApiErrorResponse,
} from "@foxglove/shared";

// Import the environment settings.
import { env } from "../config/env.js";

// Import the custom API error class.
import { ApiError } from "../utils/api-error.js";

// Convert Zod issues into simple { path, message } objects.
function zodDetails(error: ZodError): ApiErrorDetail[] {
  // Map each issue to the public detail shape.
  return error.issues.map((issue) => ({
    // Join the path segments with dots.
    path: issue.path.join("."),

    // Keep the human-readable message.
    message: issue.message,
  }));
}

// Express recognizes error middleware by its four parameters.
export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  next,
) => {
  // If the response has already started, let Express handle it.
  if (res.headersSent) {
    next(error);
    return;
  }

  // Handle our own known API errors.
  if (error instanceof ApiError) {
    // Build the standard error envelope.
    const payload: ApiErrorResponse = {
      error: {
        code: error.code,
        message: error.message,

        // Include details only when they exist.
        ...(error.details === undefined
          ? {}
          : { details: error.details }),
      },
    };

    // Send the error with its status code.
    res.status(error.statusCode).json(payload);
    return;
  }

  // Handle request-validation errors.
  if (error instanceof ZodError) {
    // Build a 400 validation error.
    const payload: ApiErrorResponse = {
      error: {
        code: "VALIDATION_ERROR",
        message: "The request contains invalid data.",
        details: zodDetails(error),
      },
    };

    // Send the response.
    res.status(400).json(payload);
    return;
  }

  // Describe the possible body-parser error fields.
  const parseError = error as {
    type?: string;
    status?: number;
  };

  // Handle malformed JSON.
  if (
    error instanceof SyntaxError &&
    parseError.type === "entity.parse.failed" &&
    parseError.status === 400
  ) {
    // Build a clear invalid-JSON error.
    const payload: ApiErrorResponse = {
      error: {
        code: "INVALID_JSON",
        message: "The request body contains invalid JSON.",
      },
    };

    // Send the response.
    res.status(400).json(payload);
    return;
  }

  // Handle request bodies that are too large.
  if (parseError.type === "entity.too.large" || parseError.status === 413) {
    // Build a payload-too-large error.
    const payload: ApiErrorResponse = {
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "The request body is too large.",
      },
    };

    // Send the response.
    res.status(413).json(payload);
    return;
  }

  // Log unexpected errors outside the test environment.
  if (env.NODE_ENV !== "test") {
    console.error("Unhandled API error:", error);
  }

  // Hide internal details from the client.
  const payload: ApiErrorResponse = {
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected server error occurred.",
    },
  };

  // Send a generic 500 response.
  res.status(500).json(payload);
};
