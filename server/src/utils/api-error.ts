// ============================================================================
// ANNOTATED: server/src/utils/api-error.ts
// This file defines the error type used by the API.
// ============================================================================

// Import the type for one field-level error detail.
import type { ApiErrorDetail } from "@foxglove/shared";

// Create a custom error class that extends JavaScript's built-in Error.
export class ApiError extends Error {
  // The HTTP status code, for example 404.
  readonly statusCode: number;

  // A stable machine-readable error code, for example BOOK_NOT_FOUND.
  readonly code: string;

  // Optional field-level details.
  readonly details?: ApiErrorDetail[];

  // Run when a new ApiError is created.
  constructor(
    // The HTTP status code.
    statusCode: number,

    // The stable error code.
    code: string,

    // The human-readable message.
    message: string,

    // Optional field-level details.
    details?: ApiErrorDetail[],
  ) {
    // Call the parent Error constructor with the message.
    super(message);

    // Set the error name.
    this.name = "ApiError";

    // Store the status code.
    this.statusCode = statusCode;

    // Store the error code.
    this.code = code;

    // Store the optional details.
    this.details = details;
  }
}
