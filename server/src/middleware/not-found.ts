// ============================================================================
// ANNOTATED: server/src/middleware/not-found.ts
// This file handles requests that no route matched.
// ============================================================================

// Import Express's request-handler type.
import type { RequestHandler } from "express";

// Import the API error response type.
import type { ApiErrorResponse } from "@foxglove/shared";

// Define the final 404 handler.
export const notFound: RequestHandler = (req, res) => {
  // Build a standard error envelope.
  const payload: ApiErrorResponse = {
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.originalUrl} was not found.`,
    },
  };

  // Send 404 with the JSON error.
  res.status(404).json(payload);
};
