import type { VideoProgress } from "@foxglove/shared";

import { getVideoProgress, updateVideoProgress } from "@/lib/api";

let writeChain: Promise<void> = Promise.resolve();

/**
 * Waits for any in-flight video progress writes before reading from the API.
 * This prevents a reopened modal from restoring a stale position while the
 * previous player's save is still completing.
 */
export async function loadVideoProgress(): Promise<VideoProgress> {
  await writeChain;
  return getVideoProgress();
}

/**
 * Serializes all video progress writes across player mounts so an older request
 * can never finish after a newer one.
 */
export function saveVideoProgress(
  playbackTime: number,
): Promise<VideoProgress> {
  const write = writeChain.then(() => updateVideoProgress(playbackTime));

  writeChain = write.then(
    () => undefined,
    () => undefined,
  );

  return write;
}
