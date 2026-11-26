import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Bookshelf } from "@/components/books/Bookshelf";
import { groupShelfBooks } from "@/lib/shelf";
import type { Book } from "@/types/reading";

interface MockReadingLog {
  books: Book[];
  recentlyAddedBookId: string | null;
  acknowledgeRecentlyAdded: ReturnType<typeof vi.fn>;
}

const { mockReadingLog, openReadingLog } = vi.hoisted(() => ({
  mockReadingLog: {
    current: {
      books: [],
      recentlyAddedBookId: null,
      acknowledgeRecentlyAdded: vi.fn(),
    } as MockReadingLog,
  },
  openReadingLog: vi.fn(),
}));

vi.mock("@/context/reading-log-context", () => ({
  useReadingLog: () => mockReadingLog.current,
}));

vi.mock("@/context/reading-log-dialog-context", () => ({
  useReadingLogDialog: () => ({ openReadingLog }),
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
const NONFICTION_ONE = book("nonfiction-1", "A True Story", "nonfiction");

function setReadingLog(overrides: Partial<MockReadingLog> = {}) {
  mockReadingLog.current = {
    books: [],
    recentlyAddedBookId: null,
    acknowledgeRecentlyAdded: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  setReadingLog();
  openReadingLog.mockReset();
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
});

describe("Bookshelf", () => {
  it("classifies books into the correct fiction and non-fiction compartments", () => {
    setReadingLog({ books: [FICTION_ONE, NONFICTION_ONE] });

    render(<Bookshelf />);

    const fiction = screen.getByTestId("bookshelf-compartment-fiction");
    const nonfiction = screen.getByTestId(
      "bookshelf-compartment-nonfiction",
    );

    expect(
      within(fiction).getByRole("heading", { name: "Fiction" }),
    ).toBeInTheDocument();
    expect(
      within(nonfiction).getByRole("heading", { name: "Non-Fiction" }),
    ).toBeInTheDocument();
    expect(
      within(fiction).getByRole("button", {
        name: "Open the reading log for First Fiction",
      }),
    ).toBeInTheDocument();
    expect(
      within(nonfiction).getByRole("button", {
        name: "Open the reading log for A True Story",
      }),
    ).toBeInTheDocument();
    expect(
      within(fiction).queryByRole("button", {
        name: "Open the reading log for A True Story",
      }),
    ).not.toBeInTheDocument();
  });

  it("renders visible spine titles and varied physical formats", () => {
    setReadingLog({ books: [FICTION_ONE, FICTION_TWO] });

    render(<Bookshelf />);

    expect(screen.getByText("First Fiction")).toBeInTheDocument();
    expect(screen.getByText("Second Fiction")).toBeInTheDocument();

    const first = screen.getByRole("button", {
      name: "Open the reading log for First Fiction",
    });
    const second = screen.getByRole("button", {
      name: "Open the reading log for Second Fiction",
    });

    const firstSlot = first.closest<HTMLElement>(".shelf-book-slot");
    const secondSlot = second.closest<HTMLElement>(".shelf-book-slot");

    expect(first.dataset.format).toMatch(/hardcover|paperback/);
    expect(second.dataset.format).toMatch(/hardcover|paperback/);
    expect(firstSlot?.style.getPropertyValue("--book-width")).not.toBe("");
    expect(firstSlot?.style.getPropertyValue("--book-height")).not.toBe("");
    expect(secondSlot?.style.getPropertyValue("--book-width")).not.toBe("");
  });

  it("groups by the existing category field and prevents duplicate ids", () => {
    const grouped = groupShelfBooks([
      FICTION_ONE,
      FICTION_ONE,
      FICTION_TWO,
      NONFICTION_ONE,
    ]);

    expect(grouped.fiction.map((entry) => entry.id)).toEqual([
      "fiction-1",
      "fiction-2",
    ]);
    expect(grouped.nonfiction.map((entry) => entry.id)).toEqual([
      "nonfiction-1",
    ]);

    setReadingLog({ books: [FICTION_ONE, FICTION_ONE, NONFICTION_ONE] });
    render(<Bookshelf />);

    expect(
      screen.getAllByRole("button", {
        name: "Open the reading log for First Fiction",
      }),
    ).toHaveLength(1);
  });

  it("shows an empty state in a compartment with no books", () => {
    setReadingLog({ books: [NONFICTION_ONE] });

    render(<Bookshelf />);

    const fiction = screen.getByTestId("bookshelf-compartment-fiction");
    const nonfiction = screen.getByTestId(
      "bookshelf-compartment-nonfiction",
    );

    expect(
      within(fiction).getByText("The fiction shelf is waiting."),
    ).toBeInTheDocument();
    expect(
      within(fiction).getByRole("link", {
        name: "Explore the catalogue",
      }),
    ).toHaveAttribute("href", "#explore");
    expect(
      within(nonfiction).getByRole("button", {
        name: "Open the reading log for A True Story",
      }),
    ).toBeInTheDocument();
  });

  it("shows both empty compartments before any books are added", () => {
    render(<Bookshelf />);

    expect(
      screen.getByText("The fiction shelf is waiting."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("The non-fiction shelf is waiting."),
    ).toBeInTheDocument();
  });

  it("renders a newly added book without a page reload", () => {
    setReadingLog({ books: [FICTION_ONE] });
    const { rerender } = render(<Bookshelf />);

    expect(
      screen.queryByRole("button", {
        name: "Open the reading log for Second Fiction",
      }),
    ).not.toBeInTheDocument();

    setReadingLog({ books: [FICTION_ONE, FICTION_TWO] });
    rerender(<Bookshelf />);

    expect(
      screen.getByRole("button", {
        name: "Open the reading log for Second Fiction",
      }),
    ).toBeInTheDocument();
  });

  it("highlights and reveals the recently added book in its compartment", () => {
    setReadingLog({
      books: [FICTION_ONE, FICTION_TWO, NONFICTION_ONE],
      recentlyAddedBookId: "fiction-2",
    });

    render(<Bookshelf />);

    const button = screen.getByRole("button", {
      name: "Open the reading log for Second Fiction",
    });

    expect(button).toHaveAttribute("data-highlighted", "true");
    expect(
      mockReadingLog.current.acknowledgeRecentlyAdded,
    ).toHaveBeenCalledTimes(1);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("opens the existing reading-log dialog with the correct book", async () => {
    const user = userEvent.setup();
    setReadingLog({ books: [FICTION_ONE, NONFICTION_ONE] });

    render(<Bookshelf />);

    const button = screen.getByRole("button", {
      name: "Open the reading log for First Fiction",
    });

    await user.click(button);

    await waitFor(
      () => {
        expect(openReadingLog).toHaveBeenCalledWith(
          FICTION_ONE.id,
          button,
        );
      },
      { timeout: 1_500 },
    );
  });

  it("supports keyboard focus and Enter activation", async () => {
    const user = userEvent.setup();
    setReadingLog({ books: [FICTION_ONE] });

    render(<Bookshelf />);

    const button = screen.getByRole("button", {
      name: "Open the reading log for First Fiction",
    });

    button.focus();
    expect(button).toHaveFocus();

    await user.keyboard("{Enter}");

    await waitFor(
      () => {
        expect(openReadingLog).toHaveBeenCalledWith(
          FICTION_ONE.id,
          button,
        );
      },
      { timeout: 1_500 },
    );
  });

  it("uses the existing cover fallback for a failed image", () => {
    setReadingLog({ books: [FICTION_ONE] });

    render(<Bookshelf />);

    const cover = screen.getByAltText(
      "Cover of First Fiction by A. Reader",
    );
    fireEvent.error(cover);

    expect(
      screen.getByAltText(
        "Placeholder cover for First Fiction by A. Reader",
      ),
    ).toHaveAttribute("src", "/covers/placeholder.svg");
  });

  it("uses the responsive bookshelf structure for contained overflow", () => {
    setReadingLog({ books: [FICTION_ONE, NONFICTION_ONE] });

    render(<Bookshelf />);

    expect(screen.getByTestId("bookshelf-frame")).toHaveClass(
      "bookshelf-frame",
    );
    expect(screen.getByTestId("bookshelf-books-fiction")).toHaveClass(
      "bookshelf-books",
    );
    expect(screen.getByTestId("bookshelf-books-nonfiction")).toHaveClass(
      "bookshelf-books",
    );
    expect(
      screen.getByTestId("bookshelf-books-fiction").querySelector(
        ".shelf-book",
      ),
    ).not.toBeNull();
  });

  it("adds another physical shelf row for a larger collection", () => {
    const manyBooks = Array.from({ length: 17 }, (_, index) =>
      book(`fiction-${index}`, `Fiction ${index}`, "fiction"),
    );
    setReadingLog({ books: manyBooks });

    render(<Bookshelf />);

    const fiction = screen.getByTestId("bookshelf-compartment-fiction");
    expect(within(fiction).getAllByRole("list")).toHaveLength(2);
  });

  it("reduces row capacity on mobile", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query.includes("max-width: 639px"),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as MediaQueryList,
    );

    const sixBooks = Array.from({ length: 6 }, (_, index) =>
      book(`mobile-fiction-${index}`, `Mobile ${index}`, "fiction"),
    );
    setReadingLog({ books: sixBooks });

    render(<Bookshelf />);

    const fiction = screen.getByTestId("bookshelf-compartment-fiction");
    expect(within(fiction).getAllByRole("list")).toHaveLength(2);
  });
});
