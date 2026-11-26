import type { VideoProgress } from "@foxglove/shared";

import {
  VIDEO_PROGRESS_ID,
  type VideoProgressDocument,
} from "../database/documents.js";
import type { AppDatabase } from "../database/index.js";
import { nowIso } from "../utils/time.js";

function mapVideoProgress(doc: VideoProgressDocument): VideoProgress {
  return {
    playbackTime: doc.playbackTime,
    updatedAt: doc.updatedAt,
  };
}

export function createVideoService(database: AppDatabase) {
  async function getProgress(): Promise<VideoProgress> {
    const progress = await database.videoProgress.findOne({
      _id: VIDEO_PROGRESS_ID,
    });

    if (!progress) {
      return {
        playbackTime: 0,
        updatedAt: null,
      };
    }

    return mapVideoProgress(progress);
  }

  async function saveProgress(
    playbackTime: number,
  ): Promise<VideoProgress> {
    const existing = await database.videoProgress.findOne({
      _id: VIDEO_PROGRESS_ID,
    });

    if (existing && existing.playbackTime === playbackTime) {
      return mapVideoProgress(existing);
    }

    const updated = await database.videoProgress.findOneAndUpdate(
      { _id: VIDEO_PROGRESS_ID },
      {
        $set: {
          playbackTime,
          updatedAt: nowIso(),
        },
      },
      {
        upsert: true,
        returnDocument: "after",
      },
    );

    return updated
      ? mapVideoProgress(updated)
      : {
          playbackTime,
          updatedAt: nowIso(),
        };
  }

  return {
    getProgress,
    saveProgress,
  };
}

export type VideoService = ReturnType<typeof createVideoService>;
