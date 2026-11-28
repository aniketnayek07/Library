import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";

import { useReadingLogDialog } from "@/context/reading-log-dialog-context";
import type { Book } from "@/types/reading";

interface ShelfBookProps {
  book: Book;
  index: number;
  highlighted?: boolean;
}

type BookFormat = "hardcover" | "paperback";

interface BookShape {
  thickness: number;
  height: number;
  depth: number;
  lean: number;
  titleSize: number;
  format: BookFormat;
  narrow: boolean;
}

function hashString(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash);
}

function parseHex(tint: string) {
  const normalized = tint.replace("#", "");

  if (!/^[0-9a-f]{6}$/i.test(normalized)) {
    return { red: 232, green: 226, blue: 214 };
  }

  return {
    red: Number.parseInt(normalized.slice(0, 2), 16),
    green: Number.parseInt(normalized.slice(2, 4), 16),
    blue: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function luminance(tint: string) {
  const { red, green, blue } = parseHex(tint);
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
}

function mixWithDark(tint: string, amount: number) {
  const { red, green, blue } = parseHex(tint);
  const blend = (channel: number) =>
    Math.round(channel * (1 - amount) + 27 * amount)
      .toString(16)
      .padStart(2, "0");

  return `#${blend(red)}${blend(green)}${blend(blue)}`;
}

function spineInk(tint: string) {
  return luminance(tint) > 0.64 ? "#1b2a22" : "#f8f3e7";
}

function getBookShape(book: Book, index: number): BookShape {
  const hash = hashString(`${book.id}|${book.title}|${book.author}`);
  const pageCount = book.pages ?? 0;
  const thickness =
    1.65 +
    (hash % 11) / 10 +
    (pageCount > 400 ? 0.24 : 0) +
    (pageCount > 520 ? 0.14 : 0);
  const height =
    8.2 +
    Math.min(1.35, Math.max(0, (pageCount - 120) / 320)) +
    (hash % 19) / 10;
  const depth = 8.25 + (hash % 12) / 10;
  const leanSeed = index % 8;
  const lean = leanSeed === 2 ? -2.6 : leanSeed === 6 ? 1.8 : 0;
  const format: BookFormat =
    hash % 3 === 0 ? "hardcover" : "paperback";

  return {
    thickness,
    height,
    depth,
    lean,
    titleSize: 0.58 + Math.min(0.1, thickness * 0.03),
    format,
    narrow: thickness < 2.05,
  };
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

export function ShelfBook({
  book,
  index,
  highlighted = false,
}: ShelfBookProps) {
  const { openReadingLog } = useReadingLogDialog();
  const [coverFailed, setCoverFailed] = useState(false);
  const [previewPosition, setPreviewPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const openingRef = useRef(false);
  const shape = getBookShape(book, index);
  const tintLuminance = luminance(book.coverTint);
  const spineBase = mixWithDark(
    book.coverTint,
    tintLuminance > 0.68 ? 0.4 : 0.24,
  );

  useEffect(() => {
    setCoverFailed(false);
  }, [book.cover]);

  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const closeOtherPreview = (event: Event) => {
      const activeBookId = (event as CustomEvent<string>).detail;
      if (activeBookId === book.id) return;

      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }

      openingRef.current = false;
      setPreviewPosition(null);
    };

    window.addEventListener("foxglove:book-preview", closeOtherPreview);
    return () =>
      window.removeEventListener("foxglove:book-preview", closeOtherPreview);
  }, [book.id]);

  const handleOpen = (event: MouseEvent<HTMLButtonElement>) => {
    if (openingRef.current) return;

    openingRef.current = true;
    const trigger = event.currentTarget;
    const rect = trigger.getBoundingClientRect();
    const previewWidth = 132;
    const previewHeight = previewWidth * 1.5;
    const left = Math.min(
      Math.max(rect.left + rect.width / 2, previewWidth / 2 + 12),
      window.innerWidth - previewWidth / 2 - 12,
    );
    const above = rect.top - previewHeight - 14;
    const top = Math.max(
      12,
      above >= 12
        ? above
        : Math.min(rect.bottom + 14, window.innerHeight - previewHeight - 12),
    );

    window.dispatchEvent(
      new CustomEvent("foxglove:book-preview", { detail: book.id }),
    );
    setPreviewPosition({ left, top });

    const open = () => {
      openingRef.current = false;
      setPreviewPosition(null);
      openReadingLog(book.id, trigger);
    };

    if (prefersReducedMotion()) {
      open();
      return;
    }

    openTimerRef.current = window.setTimeout(open, 1_500);
  };

  const style = {
    "--book-index": index,
    "--book-width": `${shape.thickness.toFixed(2)}rem`,
    "--book-height": `${shape.height.toFixed(2)}rem`,
    "--book-depth": `${shape.depth.toFixed(2)}rem`,
    "--book-lean": `${shape.lean}deg`,
    "--book-title-size": `${shape.titleSize.toFixed(2)}rem`,
    "--book-tint": book.coverTint,
    "--book-spine": spineBase,
    "--spine-ink": spineInk(spineBase),
  } as CSSProperties;

  return (
    <>
      <li className="shelf-book-slot" style={style}>
      <span className="shelf-book__shadow" aria-hidden="true" />

      <button
        type="button"
        className="shelf-book"
        data-book-id={book.id}
        data-format={shape.format}
        data-narrow={shape.narrow || undefined}
        data-highlighted={highlighted || undefined}
        aria-label={`Open the reading log for ${book.title}`}
        title={`${book.title} — ${book.author}`}
        onClick={handleOpen}
      >
        <span className="shelf-book__object">
          <span className="shelf-book__spine">
            <span className="shelf-book__spine-art" aria-hidden="true">
              <img
                src={coverFailed ? "/covers/placeholder.svg" : book.cover}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                onError={() => setCoverFailed(true)}
              />
            </span>
            <span className="shelf-book__spine-title">{book.title}</span>
            {shape.narrow ? null : (
              <span className="shelf-book__spine-author">{book.author}</span>
            )}
          </span>

          <span className="shelf-book__cover">
            <img
              src={coverFailed ? "/covers/placeholder.svg" : book.cover}
              alt={
                coverFailed
                  ? `Placeholder cover for ${book.title} by ${book.author}`
                  : `Cover of ${book.title} by ${book.author}`
              }
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setCoverFailed(true)}
            />
          </span>

          <span className="shelf-book__pages" aria-hidden="true" />
          <span className="shelf-book__top" aria-hidden="true" />
        </span>
      </button>

      {previewPosition
        ? createPortal(
            <div
              role="status"
              aria-live="polite"
              data-testid="book-cover-preview"
              className="pointer-events-none fixed inset-0 z-[100] bg-forest-deep/10"
            >
              <div
                className="book-preview"
                style={{
                  left: previewPosition.left,
                  top: previewPosition.top,
                  width: 132,
                }}
              >
                <div className="book-preview__book">
                  <div className="book-preview__inside">
                    <span className="book-preview__inside-mark">
                      Foxglove Library
                    </span>
                    <span className="book-preview__inside-title">
                      {book.title}
                    </span>
                    <span className="book-preview__inside-author">
                      {book.author}
                    </span>
                  </div>
                  <div className="book-preview__cover">
                    <img
                      src={coverFailed ? "/covers/placeholder.svg" : book.cover}
                      alt={
                        coverFailed
                          ? `Placeholder cover for ${book.title} by ${book.author}`
                          : `Cover of ${book.title} by ${book.author}`
                      }
                    />
                  </div>
                </div>
                <p className="book-preview__status">Opening reading log...</p>
              </div>
            </div>,
            document.body,
          )
        : null}
    </li>
    </>
  );
}
