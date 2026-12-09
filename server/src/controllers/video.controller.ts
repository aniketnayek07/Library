// ============================================================================
// ANNOTATED: server/src/controllers/video.controller.ts
// This file handles video progress requests.
// ============================================================================

// Import Express request/response types.
import type { Request, Response } from "express";

// Import the validation schema and response type.
import {
  videoProgressUpdateSchema,
  type VideoProgressResponse,
} from "@foxglove/shared";

// Import the video service type.
import type { VideoService } from "../services/video.service.js";

// Build the video controller.
export function createVideoController(service: VideoService) {
  // Return one handler per endpoint.
  return {
    // GET /api/video/progress
    getProgress: async (_req: Request, res: Response) => {
      // Ask the service for the saved position.
      const payload: VideoProgressResponse = {
        data: await service.getProgress(),
      };

      // Send the JSON response.
      res.json(payload);
    },

    // PUT /api/video/progress
    updateProgress: async (req: Request, res: Response) => {
      // Validate the body and extract the playback time.
      const { playbackTime } = videoProgressUpdateSchema.parse(req.body);

      // Save the new position and build the response.
      const payload: VideoProgressResponse = {
        data: await service.saveProgress(playbackTime),
      };

      // Send the saved value back to the browser.
      res.json(payload);
    },
  };
}
