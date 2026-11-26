import { z } from "zod";

export const videoProgressSchema = z.object({
  playbackTime: z.number().finite().nonnegative(),
  updatedAt: z.iso.datetime().nullable(),
});

export type VideoProgress = z.infer<typeof videoProgressSchema>;

export const videoProgressResponseSchema = z.object({
  data: videoProgressSchema,
});

export type VideoProgressResponse = z.infer<
  typeof videoProgressResponseSchema
>;

export const videoProgressUpdateSchema = z
  .object({
    playbackTime: z
      .number({ error: "playbackTime must be a number." })
      .finite("playbackTime must be finite.")
      .nonnegative("playbackTime cannot be negative."),
  })
  .strict();

export type VideoProgressUpdate = z.infer<
  typeof videoProgressUpdateSchema
>;
