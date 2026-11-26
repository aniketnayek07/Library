import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";

import { getApiErrorMessage } from "@/lib/api";
import {
  formatPlaybackTime,
  getRestoredPlaybackTime,
  positionsDiffer,
} from "@/lib/video-progress";
import {
  loadVideoProgress,
  saveVideoProgress,
} from "@/lib/video-progress-repository";
import { cn } from "@/lib/utils";

interface VideoPlayerProps {
  src: string;
  poster: string;
  illustration: string;
}

type StatusKind = "restoring" | "ready" | "saving" | "saved" | "error";

interface PlayerStatus {
  kind: StatusKind;
  message: string;
  retry?: "save";
}

export function VideoPlayer({ src, poster, illustration }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoError, setVideoError] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [status, setStatus] = useState<PlayerStatus>({
    kind: "restoring",
    message: "Restoring your place…",
  });

  const mountedRef = useRef(true);
  const savedLoadedRef = useRef(false);
  const metadataLoadedRef = useRef(false);
  const restoredRef = useRef(false);
  const loadFailedRef = useRef(false);
  const lastSavedTimeRef = useRef<number | null>(null);
  const durationRef = useRef(0);
  const queuedTimeRef = useRef<number | null>(null);
  const inFlightTimeRef = useRef<number | null>(null);
  const savingRef = useRef(false);

  const tryRestoreRef = useRef<() => void>(() => {});
  const flushCurrentRef = useRef<() => void>(() => {});

  function tryRestore() {
    if (
      restoredRef.current ||
      !savedLoadedRef.current ||
      !metadataLoadedRef.current
    ) {
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    durationRef.current = duration;
    const savedPlaybackTime = lastSavedTimeRef.current ?? 0;
    const target = getRestoredPlaybackTime(savedPlaybackTime, duration);

    restoredRef.current = true;

    if (target > 0) {
      try {
        video.currentTime = target;
      } catch {
        // A failed seek should never block playback.
      }
    }

    setRestoring(false);

    if (loadFailedRef.current) return;

    if (duration <= 0) {
      setStatus({
        kind: "error",
        message: "The film length could not be read. Starting from the beginning.",
      });
      return;
    }

    if (target > 0) {
      setStatus({
        kind: "ready",
        message: `Resumed at ${formatPlaybackTime(target)}.`,
      });
    } else if (savedPlaybackTime > 0) {
      setStatus({
        kind: "ready",
        message: "Previous viewing finished. Starting from the beginning.",
      });
    } else {
      setStatus({
        kind: "ready",
        message: "Ready from the beginning.",
      });
    }
  }

  tryRestoreRef.current = tryRestore;

  async function drainSaveQueue() {
    if (savingRef.current) return;

    const nextPlaybackTime = queuedTimeRef.current;
    if (nextPlaybackTime === null) return;

    queuedTimeRef.current = null;

    if (!positionsDiffer(nextPlaybackTime, lastSavedTimeRef.current)) {
      if (mountedRef.current) {
        setStatus({
          kind: "saved",
          message: `Saved at ${formatPlaybackTime(
            lastSavedTimeRef.current ?? nextPlaybackTime,
          )}.`,
        });
      }
      return;
    }

    savingRef.current = true;
    inFlightTimeRef.current = nextPlaybackTime;

    if (mountedRef.current) {
      setStatus({
        kind: "saving",
        message: "Saving your place…",
      });
    }

    try {
      const saved = await saveVideoProgress(nextPlaybackTime);
      lastSavedTimeRef.current = saved.playbackTime;

      if (mountedRef.current && queuedTimeRef.current === null) {
        setStatus({
          kind: "saved",
          message: `Saved at ${formatPlaybackTime(saved.playbackTime)}.`,
        });
      }
    } catch (cause) {
      if (mountedRef.current) {
        const lastSaved = lastSavedTimeRef.current;
        setStatus({
          kind: "error",
          message:
            lastSaved === null
              ? `Couldn't save your place. ${getApiErrorMessage(cause)}`
              : `Couldn't save your place. Last saved position: ${formatPlaybackTime(
                  lastSaved,
                )}.`,
          retry: "save",
        });
      }
    } finally {
      savingRef.current = false;
      inFlightTimeRef.current = null;

      if (queuedTimeRef.current !== null) {
        void drainSaveQueue();
      }
    }
  }

  function queueSave(playbackTime: number) {
    if (!Number.isFinite(playbackTime)) return;

    const duration = durationRef.current;
    const safePlaybackTime = Math.max(
      0,
      duration > 0 ? Math.min(playbackTime, duration) : playbackTime,
    );

    if (!positionsDiffer(safePlaybackTime, lastSavedTimeRef.current)) return;

    queuedTimeRef.current = safePlaybackTime;
    void drainSaveQueue();
  }

  function saveCurrentPosition() {
    const video = videoRef.current;
    if (!video || videoError || !restoredRef.current) return;

    queueSave(video.currentTime);
  }

  flushCurrentRef.current = saveCurrentPosition;

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const progress = await loadVideoProgress();
        if (!active) return;

        lastSavedTimeRef.current = progress.playbackTime;
        savedLoadedRef.current = true;
        tryRestoreRef.current();
      } catch {
        if (!active) return;

        loadFailedRef.current = true;
        lastSavedTimeRef.current = null;
        savedLoadedRef.current = true;
        setStatus({
          kind: "error",
          message: "Couldn't load your saved place. Starting from the beginning.",
        });
        tryRestoreRef.current();
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const videoElement = videoRef.current;

    const flush = () => flushCurrentRef.current();
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      const latestPlaybackTime = videoElement?.currentTime;

      mountedRef.current = false;

      if (
        videoElement &&
        restoredRef.current &&
        latestPlaybackTime !== undefined &&
        Number.isFinite(latestPlaybackTime) &&
        positionsDiffer(latestPlaybackTime, lastSavedTimeRef.current) &&
        positionsDiffer(latestPlaybackTime, queuedTimeRef.current) &&
        positionsDiffer(latestPlaybackTime, inFlightTimeRef.current)
      ) {
        const duration = durationRef.current;
        const safePlaybackTime = Math.max(
          0,
          duration > 0
            ? Math.min(latestPlaybackTime, duration)
            : latestPlaybackTime,
        );
        void saveVideoProgress(safePlaybackTime).catch(() => undefined);
      }
    };
  }, []);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;

    metadataLoadedRef.current = true;
    durationRef.current = Number.isFinite(video.duration) ? video.duration : 0;
    tryRestore();
  };

  const handleError = () => {
    setVideoError(true);
    setRestoring(false);
    setStatus({
      kind: "error",
      message: "The welcome film couldn't be loaded.",
    });
  };

  const handlePlay = () => {
    if (!mountedRef.current) return;

    setStatus((previous) =>
      previous.kind === "saving"
        ? previous
        : {
            kind: "ready",
            message: "Playing the welcome film.",
          },
    );
  };

  return (
    <>
      <div className="relative">
        {videoError ? (
          <div className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden bg-forest">
            <img
              src={illustration}
              alt=""
              className="absolute inset-0 size-full object-cover opacity-40"
            />
            <div className="relative z-10 max-w-md px-6 text-center">
              <p className="font-display text-2xl text-cream">
                The reading room is being prepared.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-cream/60">
                The welcome film will appear here once the library&apos;s video
                is added.
              </p>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              src={src}
              poster={poster}
              controls
              playsInline
              preload="metadata"
              aria-label="Foxglove Library welcome film"
              aria-busy={restoring}
              onLoadedMetadata={handleLoadedMetadata}
              onPlay={handlePlay}
              onPause={saveCurrentPosition}
              onEnded={saveCurrentPosition}
              onError={handleError}
              className="aspect-video w-full bg-forest-deep object-cover"
            >
              Your browser does not support the video element.
            </video>

            {restoring ? (
              <div className="absolute inset-0 z-10 grid place-items-center bg-forest-deep/45">
                <span
                  className="inline-flex items-center gap-2 rounded-full border border-cream/20 bg-forest-deep/85 px-4 py-2 text-[0.625rem] font-semibold tracking-[0.13em] text-cream uppercase"
                  role="status"
                >
                  <Loader2 className="size-3.5 animate-spin" />
                  Restoring your place…
                </span>
              </div>
            ) : null}
          </>
        )}
      </div>

      {!videoError ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t border-cream/10 px-5 py-3 text-[0.6875rem] text-cream/65 sm:px-6"
          aria-live="polite"
        >
          <span
            className={cn(
              "inline-flex items-center gap-2",
              status.kind === "error" && "text-gold-soft",
            )}
          >
            {status.kind === "restoring" || status.kind === "saving" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : status.kind === "error" ? (
              <AlertCircle className="size-3.5" />
            ) : (
              <Check className="size-3.5" />
            )}
            {status.message}
          </span>

          {status.retry === "save" ? (
            <button
              type="button"
              onClick={saveCurrentPosition}
              className="font-medium text-gold-soft underline underline-offset-4 transition-colors hover:text-cream"
            >
              Try again
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
