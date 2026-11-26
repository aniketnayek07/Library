import { describe, expect, it } from "vitest";

import {
  formatPlaybackTime,
  getRestoredPlaybackTime,
  positionsDiffer,
} from "@/lib/video-progress";

describe("video progress helpers", () => {
  it("starts from zero when no position has been saved", () => {
    expect(getRestoredPlaybackTime(0, 24)).toBe(0);
    expect(getRestoredPlaybackTime(-1, 24)).toBe(0);
    expect(getRestoredPlaybackTime(Number.NaN, 24)).toBe(0);
  });

  it("restores a valid saved position", () => {
    expect(getRestoredPlaybackTime(12.5, 24)).toBe(12.5);
  });

  it("starts over when the saved position is at or beyond the end", () => {
    expect(getRestoredPlaybackTime(24, 24)).toBe(0);
    expect(getRestoredPlaybackTime(30, 24)).toBe(0);
    expect(getRestoredPlaybackTime(23.8, 24)).toBe(0);
  });

  it("starts over when duration is unavailable", () => {
    expect(getRestoredPlaybackTime(12, 0)).toBe(0);
    expect(getRestoredPlaybackTime(12, Number.NaN)).toBe(0);
  });

  it("formats playback positions for status messages", () => {
    expect(formatPlaybackTime(0)).toBe("0:00");
    expect(formatPlaybackTime(9.9)).toBe("0:09");
    expect(formatPlaybackTime(65)).toBe("1:05");
    expect(formatPlaybackTime(Number.NaN)).toBe("0:00");
  });

  it("treats sub-quarter-second changes as the same position", () => {
    expect(positionsDiffer(10.1, 10)).toBe(false);
    expect(positionsDiffer(10.26, 10)).toBe(true);
    expect(positionsDiffer(10, null)).toBe(true);
  });
});
