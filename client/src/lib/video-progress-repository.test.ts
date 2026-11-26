import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VideoProgress } from "@foxglove/shared";

import { getVideoProgress, updateVideoProgress } from "@/lib/api";
import {
  loadVideoProgress,
  saveVideoProgress,
} from "@/lib/video-progress-repository";

vi.mock("@/lib/api", () => ({
  getVideoProgress: vi.fn(),
  updateVideoProgress: vi.fn(),
}));

const mockedGetVideoProgress = vi.mocked(getVideoProgress);
const mockedUpdateVideoProgress = vi.mocked(updateVideoProgress);

beforeEach(() => {
  mockedGetVideoProgress.mockReset();
  mockedUpdateVideoProgress.mockReset();
});

function progress(playbackTime: number): VideoProgress {
  return {
    playbackTime,
    updatedAt: "2026-11-24T12:00:00.000Z",
  };
}

describe("video progress repository", () => {
  it("waits for pending writes before loading progress", async () => {
    let resolveSave!: (value: VideoProgress) => void;

    mockedUpdateVideoProgress.mockImplementation(
      () =>
        new Promise<VideoProgress>((resolve) => {
          resolveSave = resolve;
        }),
    );
    mockedGetVideoProgress.mockResolvedValue(progress(10));

    const save = saveVideoProgress(10);
    const load = loadVideoProgress();

    await Promise.resolve();
    expect(mockedGetVideoProgress).not.toHaveBeenCalled();

    resolveSave(progress(10));

    await save;
    await expect(load).resolves.toEqual(progress(10));
    expect(mockedGetVideoProgress).toHaveBeenCalledTimes(1);
  });

  it("serializes writes so an older request cannot finish after a newer one", async () => {
    let resolveFirst!: (value: VideoProgress) => void;

    mockedUpdateVideoProgress
      .mockImplementationOnce(
        () =>
          new Promise<VideoProgress>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(progress(20));

    const first = saveVideoProgress(10);
    const second = saveVideoProgress(20);

    await Promise.resolve();
    expect(mockedUpdateVideoProgress).toHaveBeenCalledTimes(1);
    expect(mockedUpdateVideoProgress).toHaveBeenNthCalledWith(1, 10);

    resolveFirst(progress(10));
    await first;

    await vi.waitFor(() => {
      expect(mockedUpdateVideoProgress).toHaveBeenCalledTimes(2);
    });
    expect(mockedUpdateVideoProgress).toHaveBeenNthCalledWith(2, 20);
    await expect(second).resolves.toEqual(progress(20));
  });
});
