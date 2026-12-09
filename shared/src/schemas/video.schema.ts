// ============================================================================
// ANNOTATED: shared/src/schemas/video.schema.ts
// This file defines the video progress contract.
// ============================================================================

// Import Zod.
import { z } from "zod";

// Describe the saved video progress.
export const videoProgressSchema = z.object({
  // The playback position in seconds.
  playbackTime: z.number().finite().nonnegative(),

  // The last update timestamp, or null.
  updatedAt: z.iso.datetime().nullable(),
});

// Infer its type.
export type VideoProgress = z.infer<typeof videoProgressSchema>;

// Describe the response envelope.
export const videoProgressResponseSchema = z.object({
  data: videoProgressSchema,
});

// Infer its type.
export type VideoProgressResponse = z.infer<
  typeof videoProgressResponseSchema
>;

// Describe the update body.
export const videoProgressUpdateSchema = z
  .object({
    // The new playback position.
    playbackTime: z
      .number({ error: "playbackTime must be a number." })
      .finite("playbackTime must be finite.")
      .nonnegative("playbackTime cannot be negative."),
  })
  .strict();

// Infer its type.
export type VideoProgressUpdate = z.infer<
  typeof videoProgressUpdateSchema
>;
