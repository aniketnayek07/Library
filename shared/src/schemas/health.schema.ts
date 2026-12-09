// ============================================================================
// ANNOTATED: shared/src/schemas/health.schema.ts
// This file defines the health-check contract.
// ============================================================================

// Import Zod.
import { z } from "zod";

// Describe a healthy response.
export const healthResponseSchema = z.object({
  data: z.object({
    // The service is running.
    status: z.literal("ok"),

    // MongoDB answered.
    database: z.literal("connected"),
  }),
});

// Infer its type.
export type HealthResponse = z.infer<typeof healthResponseSchema>;
