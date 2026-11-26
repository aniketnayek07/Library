import type { Collection } from "mongodb";

import type {
  NewVideoProgressDocument,
  VideoProgressDocument,
} from "../documents.js";
import { assertPlatformUserId, assertVideoId } from "../identifiers.js";

const VIDEO_PROGRESS_PROJECTION = {
  _id: 1,
  userId: 1,
  videoId: 1,
  playbackTime: 1,
  updatedAt: 1,
} as const;

export interface VideoProgressRepository {
  findByUserAndVideo(
    userId: string,
    videoId: string,
  ): Promise<VideoProgressDocument | null>;
  listByUser(userId: string): Promise<VideoProgressDocument[]>;
  upsert(progress: NewVideoProgressDocument): Promise<VideoProgressDocument>;
  count(): Promise<number>;
}

export function createVideoProgressRepository(
  collection: Collection<VideoProgressDocument>,
): VideoProgressRepository {
  async function findByUserAndVideo(
    userId: string,
    videoId: string,
  ): Promise<VideoProgressDocument | null> {
    const user = assertPlatformUserId(userId);
    const video = assertVideoId(videoId);

    return collection.findOne(
      { userId: user, videoId: video },
      { projection: VIDEO_PROGRESS_PROJECTION },
    );
  }

  async function listByUser(
    userId: string,
  ): Promise<VideoProgressDocument[]> {
    const user = assertPlatformUserId(userId);

    return collection
      .find(
        { userId: user },
        { projection: VIDEO_PROGRESS_PROJECTION },
      )
      .sort({ updatedAt: -1 })
      .toArray();
  }

  async function upsert(
    progress: NewVideoProgressDocument,
  ): Promise<VideoProgressDocument> {
    const userId = assertPlatformUserId(progress.userId);
    const videoId = assertVideoId(progress.videoId);

    if (!Number.isFinite(progress.playbackTime) || progress.playbackTime < 0) {
      throw new Error("playbackTime must be a finite non-negative number.");
    }

    const updated = await collection.findOneAndUpdate(
      { userId, videoId },
      {
        $set: {
          userId,
          videoId,
          playbackTime: progress.playbackTime,
          updatedAt: progress.updatedAt,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        projection: VIDEO_PROGRESS_PROJECTION,
      },
    );

    if (!updated) {
      throw new Error("Could not save video progress.");
    }

    return updated;
  }

  async function count(): Promise<number> {
    return collection.countDocuments();
  }

  return {
    findByUserAndVideo,
    listByUser,
    upsert,
    count,
  };
}
