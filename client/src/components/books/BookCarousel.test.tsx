import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookCarousel } from "@/components/books/BookCarousel";
import { CategorySection } from "@/components/sections/CategorySection";
import type { Book } from "@/types/reading";

interface MockReadingLog {
  books: Book[];
  log: Record<string, { page: number; finishedOn: string | null }>;
  recentlyAddedBookId: string | null;
  acknowledgeRecentlyAdded: ReturnType<typeof vi.fn>;
}

const { mockReadingLog } = vi.hoisted(() => ({
  mockReadingLog: {
    current: {
      books: [],
      log: {},
      recentlyAddedBookId: null,
      acknowledgeRecentlyAdded: vi.fn(),
    } as MockReadingLog,
  },
}));

vi.mock("@/context/reading-log-context", () => ({
  useReadingLog: () => mockReadingLog.current,
}));

vi.mock("@/context/reading-log-dialog-context", () => ({
  useReadingLogDialog: () => ({ openReadingLog: vi.fn() }),
}));

function book(
  id: string,
  title: string,
  category: Book["category"],
  pages = 300,
): Book {
  return {
    id,
    title,
    author: "A. Reader",
    category,
    pages,
    published: "2001",
    cover: `/covers/${id}.svg`,
    coverTint: "#e3e9dc",
    blurb: "A book for the shelf.",
  };
}

const FICTION_ONE = book("fiction-1", "First Fiction", "fiction");
const FICTION_TWO = book("fiction-2", "Second Fiction", "fiction", 320);
const FICTION_THREE = book("fiction-3", "Third Fiction", "fiction", 180);
const NONFICTION_ONE = book("nonfiction-1", "A True Story", "nonfiction");

function setReadingLog(overrides: Partial<MockReadingLog> = {}) {
  mockReadingLog.current = {
    books: [],
    log: {},
    recentlyAddedBookId: null,
    acknowledgeRecentlyAdded: vi.fn(),
    ...overrides,
  };
}

function getTrack(label: string) {
  const region = screen.getByRole("region", { name: `${label} books` });
  const track = region.querySelector("ul");
  if (!track) throw new Error("Carousel track not found");
  return track;
}

function makeOverflowing(track: HTMLUListElement) {
  let scrollLeft = 0;

  Object.defineProperty(track, "scrollWidth", {
    configurable: true,
    value: 1_200,
  });
  Object.defineProperty(track, "clientWidth", {
    configurable: true,
    value: 400,
  });
  Object.defineProperty(track, "scrollLeft", {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value;
    },
  });

  const scrollBy = vi.fn();
  Object.defineProperty(track, "scrollBy", {
    configurable: true,
    value: scrollBy,
  });

  const scrollTo = vi.fn();
  Object.defineProperty(track, "scrollTo", {
    configurable: true,
    value: scrollTo,
  });

  fireEvent(window, new Event("resize"));

  return {
    scrollBy,
    scrollTo,
    moveTo(value: number) {
      scrollLeft = value;
      fireEvent.scroll(track);
    },
  };
}

beforeEach(() => {
  setReadingLog();
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: vi.fn(),
  });
});

describe("BookCarousel", () => {
  it("renders the books in the order supplied by the shelf", () => {
    render(
      <BookCarousel
        books={[FICTION_ONE, FICTION_TWO, FICTION_THREE]}
        category="fiction"
        label="Fiction"
      />,
    );

    const region = screen.getByRole("region", { name: "Fiction books" });
    const items = [
      ...region.querySelectorAll<HTMLElement>("li[data-book-id]"),
    ];

    expect(items).toHaveLength(3);
    expect(items.map((item) => item.dataset.bookId)).toEqual([
      FICTION_ONE.id,
      FICTION_TWO.id,
      FICTION_THREE.id,
    ]);
    expect(
      items.map((item) => item.querySelector("h4")?.textContent),
    ).toEqual(["First Fiction", "Second Fiction", "Third Fiction"]);
  });

  it("falls back to the editorial placeholder when a cover fails", () => {
    render(
      <BookCarousel
        books={[FICTION_ONE]}
        category="fiction"
        label="Fiction"
      />,
    );

    const cover = screen.getByAltText(
      "Cover of First Fiction by A. Reader",
    );
    fireEvent.error(cover);

    const placeholder = screen.getByAltText(
      "Placeholder cover for First Fiction by A. Reader",
    );
    expect(placeholder).toHaveAttribute("src", "/covers/placeholder.svg");
  });

  it("hides navigation when the collection fits", () => {
    render(
      <BookCarousel
        books={[FICTION_ONE]}
        category="fiction"
        label="Fiction"
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Previous Fiction books" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Next Fiction books" }),
    ).not.toBeInTheDocument();
  });

  it("shows arrows when overflowing and navigates one card at a time", async () => {
    const user = userEvent.setup();
    render(
      <BookCarousel
        books={[FICTION_ONE, FICTION_TWO, FICTION_THREE]}
        category="fiction"
        label="Fiction"
      />,
    );

    const overflow = makeOverflowing(getTrack("Fiction"));

    const previous = await screen.findByRole("button", {
      name: "Previous Fiction books",
    });
    const next = screen.getByRole("button", {
      name: "Next Fiction books",
    });

    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();

    await user.click(next);
    expect(overflow.scrollBy).toHaveBeenCalledWith({
      left: 300,
      behavior: "smooth",
    });

    overflow.moveTo(800);

    await waitFor(() => {
      expect(next).toBeDisabled();
      expect(previous).toBeEnabled();
    });

    await user.click(previous);
    expect(overflow.scrollBy).toHaveBeenLastCalledWith({
      left: -300,
      behavior: "smooth",
    });
  });

  it("scrolls with the keyboard when the carousel region is focused", async () => {
    const user = userEvent.setup();
    render(
      <BookCarousel
        books={[FICTION_ONE, FICTION_TWO, FICTION_THREE]}
        category="fiction"
        label="Fiction"
      />,
    );

    const overflow = makeOverflowing(getTrack("Fiction"));
    const region = screen.getByRole("region", { name: "Fiction books" });
    region.focus();

    await user.keyboard("{ArrowRight}");
    expect(overflow.scrollBy).toHaveBeenCalledWith({
      left: 300,
      behavior: "smooth",
    });

    await user.keyboard("{End}");
    expect(overflow.scrollTo).toHaveBeenCalledWith({
      left: 1_200,
      behavior: "smooth",
    });
  });

  it("highlights a newly added book and acknowledges the reveal", async () => {
    const onHighlightHandled = vi.fn();

    render(
      <BookCarousel
        books={[FICTION_ONE, FICTION_TWO, FICTION_THREE]}
        category="fiction"
        label="Fiction"
        highlightBookId={FICTION_TWO.id}
        onHighlightHandled={onHighlightHandled}
      />,
    );

    await waitFor(() => {
      expect(onHighlightHandled).toHaveBeenCalledTimes(1);
    });

    const card = document.querySelector<HTMLElement>(
      `[data-book-id="${FICTION_TWO.id}"] article`,
    );
    expect(card).toHaveAttribute("data-highlighted", "true");
  });

  it("does not mark a book in another category as handled", () => {
    const onHighlightHandled = vi.fn();

    render(
      <BookCarousel
        books={[FICTION_ONE]}
        category="fiction"
        label="Fiction"
        highlightBookId="nonfiction-1"
        onHighlightHandled={onHighlightHandled}
      />,
    );

    expect(onHighlightHandled).not.toHaveBeenCalled();
  });

  it("renders an empty-category state instead of an empty track", () => {
    render(
      <BookCarousel books={[]} category="fiction" label="Fiction" />,
    );

    expect(
      screen.getByText("The fiction shelf is waiting."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Explore the catalogue" }),
    ).toHaveAttribute("href", "#explore");
    expect(
      screen.queryByRole("region", { name: "Fiction books" }),
    ).not.toBeInTheDocument();
  });
});

describe("CategorySection carousel integration", () => {
  it("filters to the correct category and keeps the shelf count", () => {
    setReadingLog({
      books: [FICTION_ONE, FICTION_TWO, NONFICTION_ONE],
    });

    render(<CategorySection category="fiction" index="01" />);

    expect(
      screen.getByRole("heading", { name: "Fiction" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 books · 620 pages"),
    ).toBeInTheDocument();
    expect(screen.getByText("First Fiction")).toBeInTheDocument();
    expect(screen.getByText("Second Fiction")).toBeInTheDocument();
    expect(screen.queryByText("A True Story")).not.toBeInTheDocument();
  });

  it("renders the empty state for a category with no books", () => {
    setReadingLog({ books: [NONFICTION_ONE] });

    render(<CategorySection category="fiction" index="01" />);

    expect(
      screen.getByText("The fiction shelf is waiting."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("0 books · 0 pages"),
    ).toBeInTheDocument();
  });
});
