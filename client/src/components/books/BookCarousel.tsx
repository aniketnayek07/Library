import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { ChevronLeft, ChevronRight, LibraryBig } from "lucide-react";

import { BookCard } from "@/components/books/BookCard";
import { cn } from "@/lib/utils";
import type { Book, Category } from "@/types/reading";

interface BookCarouselProps {
  books: Book[];
  category: Category;
  label: string;
  highlightBookId?: string | null;
  onHighlightHandled?: () => void;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}

function categoryCopy(category: Category) {
  return category === "fiction" ? "fiction" : "nonfiction";
}

export function BookCarousel({
  books,
  category,
  label,
  highlightBookId = null,
  onHighlightHandled,
}: BookCarouselProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const instructionsId = useId();
  const trackId = useId();
  const highlightTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const handledHighlightRef = useRef<string | null>(null);

  const [hasOverflow, setHasOverflow] = useState(false);
  const [canPrevious, setCanPrevious] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const updateControls = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const maximumScroll = Math.max(
      0,
      track.scrollWidth - track.clientWidth,
    );

    setHasOverflow(maximumScroll > 1);
    setCanPrevious(track.scrollLeft > 1);
    setCanNext(track.scrollLeft < maximumScroll - 1);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    updateControls();
    track.addEventListener("scroll", updateControls, { passive: true });
    window.addEventListener("resize", updateControls);

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => updateControls());

    observer?.observe(track);
    if (track.firstElementChild) observer?.observe(track.firstElementChild);

    return () => {
      track.removeEventListener("scroll", updateControls);
      window.removeEventListener("resize", updateControls);
      observer?.disconnect();
    };
  }, [books.length, updateControls]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!highlightBookId) {
      handledHighlightRef.current = null;
      return;
    }

    if (handledHighlightRef.current === highlightBookId) return;

    const track = trackRef.current;
    if (!track) return;

    const card = [...track.querySelectorAll<HTMLElement>("[data-book-id]")].find(
      (element) => element.dataset.bookId === highlightBookId,
    );

    if (!card) return;

    handledHighlightRef.current = highlightBookId;
    setHighlightedId(highlightBookId);
    onHighlightHandled?.();

    const revealCard = () => {
      const trackRect = track.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const centeredLeft =
        track.scrollLeft +
        cardRect.left -
        trackRect.left -
        (track.clientWidth - cardRect.width) / 2;

      track.scrollTo({
        left: Math.max(0, centeredLeft),
        behavior: scrollBehavior(),
      });
    };

    revealCard();

    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }

    // Re-run after the shelf route settles and card layout is stable. The first
    // call still moves the track immediately.
    scrollTimerRef.current = window.setTimeout(revealCard, 900);

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }

    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId((current) =>
        current === highlightBookId ? null : current,
      );
    }, 4_500);
  }, [books, highlightBookId, onHighlightHandled]);

  const scrollByCard = useCallback(
    (direction: -1 | 1) => {
      const track = trackRef.current;
      if (!track) return;

      const card = track.querySelector<HTMLElement>("[data-book-id]");
      const measuredGap = Number.parseFloat(
        getComputedStyle(track).columnGap,
      );
      const gap = Number.isFinite(measuredGap) ? measuredGap : 20;
      const cardWidth = card?.getBoundingClientRect().width ?? 0;
      const amount = (cardWidth > 0 ? cardWidth : 280) + gap;

      track.scrollBy({
        left: amount * direction,
        behavior: scrollBehavior(),
      });
    },
    [],
  );

  const scrollToEdge = useCallback((edge: "start" | "end") => {
    const track = trackRef.current;
    if (!track) return;

    track.scrollTo({
      left: edge === "start" ? 0 : track.scrollWidth,
      behavior: scrollBehavior(),
    });
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;

    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollByCard(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollByCard(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      scrollToEdge("start");
    } else if (event.key === "End") {
      event.preventDefault();
      scrollToEdge("end");
    }
  };

  if (books.length === 0) {
    return (
      <div className="mt-8 rounded-[22px] border border-dashed border-line-strong/80 bg-surface/45 px-6 py-10 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full border border-line-strong bg-paper text-gold-ink">
          <LibraryBig className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-4 font-display text-2xl leading-tight text-ink">
          The {categoryCopy(category)} shelf is waiting.
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          Find something in the catalogue and add it to your{" "}
          {categoryCopy(category)} shelf.
        </p>
        <a
          href="#explore"
          className="mt-5 inline-flex items-center justify-center rounded-full border border-line-strong bg-surface px-4 py-2 text-[0.6875rem] font-semibold tracking-[0.12em] text-forest uppercase transition-colors hover:border-forest/40 hover:bg-forest hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/40 focus-visible:outline-none"
        >
          Explore the catalogue
        </a>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {hasOverflow ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[0.625rem] font-semibold tracking-[0.14em] text-ink-soft uppercase md:hidden">
            Swipe to browse
          </p>
          <div className="ml-auto hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              disabled={!canPrevious}
              aria-label={`Previous ${label} books`}
              aria-controls={trackId}
              className="grid size-10 place-items-center rounded-full border border-line-strong bg-surface text-forest shadow-soft transition-[background-color,border-color,color,opacity] duration-200 hover:border-forest/40 hover:bg-forest hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              disabled={!canNext}
              aria-label={`Next ${label} books`}
              aria-controls={trackId}
              className="grid size-10 place-items-center rounded-full border border-line-strong bg-surface text-forest shadow-soft transition-[background-color,border-color,color,opacity] duration-200 hover:border-forest/40 hover:bg-forest hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <p id={instructionsId} className="sr-only">
        Use the left and right arrow keys to browse this carousel.
      </p>

      <div className="relative">
        {canPrevious ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-paper via-paper/70 to-transparent"
          />
        ) : null}
        {canNext ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-paper via-paper/70 to-transparent"
          />
        ) : null}

        <div
          role="region"
          aria-roledescription="carousel"
          aria-label={`${label} books`}
          aria-describedby={instructionsId}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          className="rounded-[22px] focus-visible:ring-2 focus-visible:ring-gold/40 focus-visible:outline-none"
        >
          <ul
            ref={trackRef}
            id={trackId}
            className={cn(
              "flex snap-x snap-proximity items-stretch gap-5 overflow-x-auto overflow-y-hidden py-2 pb-6",
              "overscroll-x-contain scroll-px-1 motion-safe:scroll-smooth",
              "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            )}
          >
            {books.map((book) => (
              <li
                key={book.id}
                data-book-id={book.id}
                className="w-[min(78vw,18rem)] shrink-0 snap-start sm:w-[18rem] md:w-[18.5rem] lg:w-[19rem]"
              >
                <BookCard
                  book={book}
                  highlighted={highlightedId === book.id}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
