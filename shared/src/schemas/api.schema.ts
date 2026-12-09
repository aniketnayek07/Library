// ============================================================================
// ANNOTATED: shared/src/schemas/api.schema.ts
// This file defines the standard API error shape.
// ============================================================================

// Import Zod.
import { z } from "zod";

// Describe one field-level error detail.
export const apiErrorDetailSchema = z.object({
  // The field path, for example "page".
  path: z.string(),

  // The human-readable problem.
  message: z.string().min(1),
});

// Infer its type.
export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;

// Describe the error body.
export const apiErrorBodySchema = z.object({
  // A stable machine-readable code.
  code: z.string().min(1),

  // A human-readable message.
  message: z.string().min(1),

  // Optional field-level details.
  details: z.array(apiErrorDetailSchema).optional(),
});

// Infer its type.
export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>;

// Describe the full error response.
export const apiErrorResponseSchema = z.object({
  error: apiErrorBodySchema,
});

// Infer its type.
export type ApiErrorResponse = z.infer<
  typeof apiErrorResponseSchema
>;
