import type { Request, Response } from "express";
import {
  videoProgressUpdateSchema,
  type VideoProgressResponse,
} from "@foxglove/shared";

import type { VideoService } from "../services/video.service.js";

export function createVideoController(service: VideoService) {
  return {
    getProgress: async (_req: Request, res: Response) => {
      const payload: VideoProgressResponse = {
        data: await service.getProgress(),
      };
      res.json(payload);
    },

    updateProgress: async (req: Request, res: Response) => {
      const { playbackTime } = videoProgressUpdateSchema.parse(req.body);
      const payload: VideoProgressResponse = {
        data: await service.saveProgress(playbackTime),
      };
      res.json(payload);
    },
  };
}
