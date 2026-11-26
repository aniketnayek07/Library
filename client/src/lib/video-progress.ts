const POSITION_EPSILON_SECONDS = 0.25;
const END_EPSILON_SECONDS = 0.5;

/**
 * Returns the position the player should restore to.
 *
 * A saved position at or beyond the end of the video starts over from zero so
 * reopening a finished welcome film never traps the reader at a dead end.
 */
export function getRestoredPlaybackTime(
  savedPlaybackTime: number,
  duration: number,
) {
  if (!Number.isFinite(savedPlaybackTime) || savedPlaybackTime <= 0) return 0;
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  if (savedPlaybackTime >= duration - END_EPSILON_SECONDS) return 0;

  return Math.min(savedPlaybackTime, duration);
}

export function positionsDiffer(
  nextPlaybackTime: number,
  lastSavedPlaybackTime: number | null,
) {
  if (lastSavedPlaybackTime === null) return true;
  return (
    Math.abs(nextPlaybackTime - lastSavedPlaybackTime) >=
    POSITION_EPSILON_SECONDS
  );
}

export function formatPlaybackTime(seconds: number) {
  const safeSeconds = Number.isFinite(seconds)
    ? Math.max(0, Math.floor(seconds))
    : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;

  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}
