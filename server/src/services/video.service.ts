// ============================================================================
// ANNOTATED: server/src/services/video.service.ts
// This file reads and writes the one shared video bookmark.
// ============================================================================

// Import the public video progress type.
import type { VideoProgress } from "@foxglove/shared";

// Import the fixed document ID and database document type.
import {
  VIDEO_PROGRESS_ID,
  type VideoProgressDocument,
} from "../database/documents.js";

// Import the database type.
import type { AppDatabase } from "../database/index.js";

// Import the timestamp helper.
import { nowIso } from "../utils/time.js";

// Convert a database document into the public API shape.
function mapVideoProgress(doc: VideoProgressDocument): VideoProgress {
  // Return only the fields the API exposes.
  return {
    playbackTime: doc.playbackTime,
    updatedAt: doc.updatedAt,
  };
}

// Build the video service.
export function createVideoService(database: AppDatabase) {
  // Read the saved video position.
  async function getProgress(): Promise<VideoProgress> {
    // Look for the single document with the fixed ID "welcome".
    const progress = await database.videoProgress.findOne({
      _id: VIDEO_PROGRESS_ID,
    });

    // If no document exists yet, return the default starting state.
    if (!progress) {
      return {
        playbackTime: 0,
        updatedAt: null,
      };
    }

    // Otherwise return the saved document in API shape.
    return mapVideoProgress(progress);
  }

  // Save a new video position.
  async function saveProgress(
    playbackTime: number,
  ): Promise<VideoProgress> {
    // Find the existing document first.
    const existing = await database.videoProgress.findOne({
      _id: VIDEO_PROGRESS_ID,
    });

    // If the saved position is exactly the same, skip the write.
    if (existing && existing.playbackTime === playbackTime) {
      return mapVideoProgress(existing);
    }

    // Update the document, or insert it if it does not exist.
    const updated = await database.videoProgress.findOneAndUpdate(
      // Find the fixed document.
      { _id: VIDEO_PROGRESS_ID },

      // Set the new position and timestamp.
      {
        $set: {
          playbackTime,
          updatedAt: nowIso(),
        },
      },

      // Create it if missing and return the new version.
      {
        upsert: true,
        returnDocument: "after",
      },
    );

    // Return the updated document, or a safe fallback.
    return updated
      ? mapVideoProgress(updated)
      : {
          playbackTime,
          updatedAt: nowIso(),
        };
  }

  // Expose the service functions.
  return {
    getProgress,
    saveProgress,
  };
}

// Create a TypeScript type for the service.
export type VideoService = ReturnType<typeof createVideoService>;
