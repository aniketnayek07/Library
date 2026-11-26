import { useRef, useState } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book, CatalogBook, CatalogWork } from "@foxglove/shared";

import { CatalogBookDetailsDialog } from "@/components/explore/CatalogBookDetailsDialog";
import {
  ApiRequestError,
  addBookToShelf,
  getCatalogWork,
} from "@/lib/api";

const { mockRefreshBooks, mockMarkRecentlyAdded } = vi.hoisted(() => ({
  mockRefreshBooks: vi.fn(),
  mockMarkRecentlyAdded: vi.fn(),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    getCatalogWork: vi.fn(),
    addBookToShelf: vi.fn(),
  };
});

vi.mock("@/context/reading-log-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/context/reading-log-context")>();
  return {
    ...actual,
    useReadingLog: () => ({
      refreshBooks: mockRefreshBooks,
      markRecentlyAdded: mockMarkRecentlyAdded,
    }),
  };
});

const mockedGetCatalogWork = vi.mocked(getCatalogWork);
const mockedAddBookToShelf = vi.mocked(addBookToShelf);

const BOOK_A: CatalogBook = {
  workKey: "/works/OL700W",
  title: "The Left Hand of Darkness",
  authors: ["Ursula K. Le Guin"],
  publicationYear: 1969,
  coverId: null,
  coverUrl: null,
  isbn: "9780441478125",
  subjects: ["Science fiction"],
  openLibraryUrl: "https://openlibrary.org/works/OL700W",
};

const WORK_A: CatalogWork = {
  workKey: "/works/OL700W",
  title: "The Left Hand of Darkness",
  description: "A landmark work of science fiction.",
  authors: ["Ursula K. Le Guin"],
  publicationYear: 1969,
  coverId: null,
  coverUrl: null,
  subjects: ["Science fiction", "Gender", "Anthropology"],
  openLibraryUrl: "https://openlibrary.org/works/OL700W",
};

const BOOK_B: CatalogBook = {
  ...BOOK_A,
  workKey: "/works/OL701W",
  title: "The Dispossessed",
  openLibraryUrl: "https://openlibrary.org/works/OL701W",
};

const WORK_B: CatalogWork = {
  ...WORK_A,
  workKey: "/works/OL701W",
  title: "The Dispossessed",
  description: "An ambiguous utopia.",
  openLibraryUrl: "https://openlibrary.org/works/OL701W",
};

const ADDED_BOOK: Book = {
  id: "lib-added-book",
  title: WORK_A.title,
  author: "Ursula K. Le Guin",
  category: "fiction",
  cover: "/covers/placeholder.svg",
  coverTint: "#e8e2d6",
  blurb: "A landmark work of science fiction.",
  catalogWorkKey: WORK_A.workKey,
  publishedYear: 1969,
  totalPages: 223,
  currentPage: 0,
  isRead: false,
  finishedOn: null,
  createdAt: "2026-11-25T00:00:00.000Z",
  updatedAt: "2026-11-25T00:00:00.000Z",
};

function Harness({ book, openInitially = true }: { book: CatalogBook; openInitially?: boolean }) {
  const [open, setOpen] = useState(openInitially);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button ref={triggerRef} type="button">
        Card trigger
      </button>
      <CatalogBookDetailsDialog
        book={book}
        open={open}
        onOpenChange={setOpen}
        onAfterClose={() => triggerRef.current?.focus()}
      />
    </>
  );
}

beforeEach(() => {
  mockedGetCatalogWork.mockReset();
  mockedGetCatalogWork.mockResolvedValue(WORK_A);
  mockedAddBookToShelf.mockReset();
  mockRefreshBooks.mockReset();
  mockRefreshBooks.mockResolvedValue([]);
  mockMarkRecentlyAdded.mockReset();
});

describe("CatalogBookDetailsDialog", () => {
  it("shows a loading skeleton before rendering the work", async () => {
    let resolveWork!: (work: CatalogWork) => void;
    mockedGetCatalogWork.mockImplementation(
      () =>
        new Promise<CatalogWork>((resolve) => {
          resolveWork = resolve;
        }),
    );

    render(<Harness book={BOOK_A} />);

    expect(screen.getByText("Fetching catalogue details…")).toBeInTheDocument();

    resolveWork(WORK_A);

    expect(
      await screen.findByRole("heading", { name: WORK_A.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("A landmark work of science fiction."),
    ).toBeInTheDocument();
  });

  it("renders complete metadata and graceful unavailable fields", async () => {
    render(<Harness book={BOOK_A} />);

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: WORK_A.title }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Ursula K. Le Guin"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("A landmark work of science fiction."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("1969")).toBeInTheDocument();
    expect(within(dialog).getByText("9780441478125")).toBeInTheDocument();
    expect(within(dialog).getByText("Science fiction")).toBeInTheDocument();
    expect(within(dialog).getByText("Gender")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Not available")).toHaveLength(3);
    expect(
      within(dialog).getByRole("link", {
        name: /view the work on open library/i,
      }),
    ).toHaveAttribute("href", WORK_A.openLibraryUrl);
    expect(
      within(dialog).getByAltText(`Placeholder cover for ${WORK_A.title}`),
    ).toHaveAttribute("src", "/covers/placeholder.svg");
  });

  it("uses fallbacks when optional metadata is missing", async () => {
    mockedGetCatalogWork.mockResolvedValue({
      ...WORK_A,
      description: null,
      authors: [],
      publicationYear: null,
      coverId: null,
      coverUrl: null,
      subjects: [],
    });

    render(
      <Harness
        book={{
          ...BOOK_A,
          authors: [],
          isbn: null,
          coverUrl: null,
          publicationYear: null,
          subjects: [],
        }}
      />,
    );

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Author unknown")).toBeInTheDocument();
    expect(
      within(dialog).getByText("No description is available for this work."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Unknown")).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "No subject information is available for this work.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByText("Not available")).toHaveLength(4);
  });

  it("distinguishes a connectivity error and retries successfully", async () => {
    mockedGetCatalogWork
      .mockRejectedValueOnce(
        new ApiRequestError(
          "The library server is unreachable.",
          "NETWORK_ERROR",
        ),
      )
      .mockResolvedValueOnce(WORK_A);
    const user = userEvent.setup();

    render(<Harness book={BOOK_A} />);

    expect(
      await screen.findByText("The library is out of reach."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("The library server is unreachable."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /try again/i }));

    expect(
      await screen.findByRole("heading", { name: WORK_A.title }),
    ).toBeInTheDocument();
    expect(mockedGetCatalogWork).toHaveBeenCalledTimes(2);
  });

  it("shows an upstream timeout message", async () => {
    mockedGetCatalogWork.mockRejectedValueOnce(
      new ApiRequestError(
        "Open Library took too long to respond.",
        "CATALOG_TIMEOUT",
      ),
    );

    render(<Harness book={BOOK_A} />);

    expect(
      await screen.findByText("The catalogue is taking a pause."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Open Library took too long to respond."),
    ).toBeInTheDocument();
  });

  it("closes through the close button and restores focus", async () => {
    const user = userEvent.setup();
    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Card trigger" })).toHaveFocus();
  });

  it("closes with Escape and restores focus", async () => {
    const user = userEvent.setup();
    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Card trigger" })).toHaveFocus();
  });

  it("closes when the backdrop is clicked", async () => {
    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    fireEvent.pointerDown(document.body, { button: 0 });
    fireEvent.pointerUp(document.body, { button: 0 });
    fireEvent.click(document.body, { button: 0 });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("validates the shelf category and page count before submitting", async () => {
    const user = userEvent.setup();
    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(
      screen.getByRole("button", { name: /^add to my shelf$/i }),
    );
    await user.click(screen.getByRole("button", { name: /confirm add/i }));

    expect(
      screen.getByText("Choose Fiction or Nonfiction."),
    ).toBeInTheDocument();
    expect(mockedAddBookToShelf).not.toHaveBeenCalled();

    await user.click(screen.getByRole("radio", { name: "Fiction" }));
    await user.click(screen.getByRole("button", { name: /confirm add/i }));

    expect(
      screen.getByText("Page count must be at least 1."),
    ).toBeInTheDocument();
    expect(mockedAddBookToShelf).not.toHaveBeenCalled();
  });

  it("submits the exact request payload and refreshes My Shelf", async () => {
    const user = userEvent.setup();
    mockedAddBookToShelf.mockResolvedValue(ADDED_BOOK);
    mockRefreshBooks.mockResolvedValue([ADDED_BOOK]);

    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(
      screen.getByRole("button", { name: /^add to my shelf$/i }),
    );
    await user.click(screen.getByRole("radio", { name: "Fiction" }));
    await user.type(screen.getByLabelText("Page count"), "223");
    await user.click(screen.getByRole("button", { name: /confirm add/i }));

    expect(
      await screen.findByText("Added to My Shelf"),
    ).toBeInTheDocument();
    expect(mockedAddBookToShelf).toHaveBeenCalledWith({
      workKey: BOOK_A.workKey,
      category: "Fiction",
      totalPages: 223,
    });
    expect(mockRefreshBooks).toHaveBeenCalledTimes(1);
    expect(mockMarkRecentlyAdded).toHaveBeenCalledWith(ADDED_BOOK.id);
    expect(
      screen.getByRole("link", { name: "View My Shelf" }),
    ).toHaveAttribute("href", "#fiction");
  });

  it("shows a submission state and prevents double submission", async () => {
    const user = userEvent.setup();
    let resolveAdd!: (book: Book) => void;
    mockedAddBookToShelf.mockImplementation(
      () =>
        new Promise<Book>((resolve) => {
          resolveAdd = resolve;
        }),
    );

    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(
      screen.getByRole("button", { name: /^add to my shelf$/i }),
    );
    await user.click(screen.getByRole("radio", { name: "Fiction" }));
    await user.type(screen.getByLabelText("Page count"), "223");

    const confirm = screen.getByRole("button", { name: /confirm add/i });
    await user.click(confirm);
    await user.click(confirm);

    expect(screen.getByText("Adding…")).toBeInTheDocument();
    expect(mockedAddBookToShelf).toHaveBeenCalledTimes(1);

    resolveAdd(ADDED_BOOK);
    expect(
      await screen.findByText("Added to My Shelf"),
    ).toBeInTheDocument();
  });

  it("handles a duplicate response and refreshes the shelf", async () => {
    const user = userEvent.setup();
    mockedAddBookToShelf.mockRejectedValue(
      new ApiRequestError("This book is already in the library.", "BOOK_ALREADY_EXISTS"),
    );
    mockRefreshBooks.mockResolvedValue([ADDED_BOOK]);

    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(
      screen.getByRole("button", { name: /^add to my shelf$/i }),
    );
    await user.click(screen.getByRole("radio", { name: "Fiction" }));
    await user.type(screen.getByLabelText("Page count"), "223");
    await user.click(screen.getByRole("button", { name: /confirm add/i }));

    expect(
      await screen.findByText("Already in My Shelf"),
    ).toBeInTheDocument();
    expect(mockRefreshBooks).toHaveBeenCalledTimes(1);
  });

  it("reconciles an uncertain network outcome against My Shelf", async () => {
    const user = userEvent.setup();
    mockedAddBookToShelf.mockRejectedValue(
      new ApiRequestError(
        "The library server is unreachable.",
        "NETWORK_ERROR",
      ),
    );
    mockRefreshBooks.mockResolvedValue([ADDED_BOOK]);

    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(
      screen.getByRole("button", { name: /^add to my shelf$/i }),
    );
    await user.click(screen.getByRole("radio", { name: "Fiction" }));
    await user.type(screen.getByLabelText("Page count"), "223");
    await user.click(screen.getByRole("button", { name: /confirm add/i }));

    expect(
      await screen.findByText("Already in My Shelf"),
    ).toBeInTheDocument();
    expect(mockRefreshBooks).toHaveBeenCalledTimes(1);
  });

  it("reports an uncertain outcome when reconciliation cannot find the book", async () => {
    const user = userEvent.setup();
    mockedAddBookToShelf.mockRejectedValue(
      new ApiRequestError(
        "The library server took too long to respond.",
        "API_TIMEOUT",
      ),
    );
    mockRefreshBooks.mockResolvedValue([]);

    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(
      screen.getByRole("button", { name: /^add to my shelf$/i }),
    );
    await user.click(screen.getByRole("radio", { name: "Fiction" }));
    await user.type(screen.getByLabelText("Page count"), "223");
    await user.click(screen.getByRole("button", { name: /confirm add/i }));

    expect(
      await screen.findByText(/couldn't confirm whether the book was added/i),
    ).toBeInTheDocument();
    expect(mockRefreshBooks).toHaveBeenCalledTimes(1);
  });

  it("shows an upstream catalogue timeout without claiming success", async () => {
    const user = userEvent.setup();
    mockedAddBookToShelf.mockRejectedValue(
      new ApiRequestError(
        "Open Library took too long to respond.",
        "CATALOG_TIMEOUT",
      ),
    );

    render(<Harness book={BOOK_A} />);

    await screen.findByRole("heading", { name: WORK_A.title });
    await user.click(
      screen.getByRole("button", { name: /^add to my shelf$/i }),
    );
    await user.click(screen.getByRole("radio", { name: "Fiction" }));
    await user.type(screen.getByLabelText("Page count"), "223");
    await user.click(screen.getByRole("button", { name: /confirm add/i }));

    expect(
      await screen.findByText("Open Library took too long to respond."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Added to My Shelf")).not.toBeInTheDocument();
    expect(mockRefreshBooks).not.toHaveBeenCalled();
  });

  it("ignores a stale response after switching books", async () => {
    let resolveFirst!: (work: CatalogWork) => void;
    let resolveSecond!: (work: CatalogWork) => void;

    mockedGetCatalogWork
      .mockImplementationOnce(
        () =>
          new Promise<CatalogWork>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<CatalogWork>((resolve) => {
            resolveSecond = resolve;
          }),
      );

    const { rerender } = render(<Harness book={BOOK_A} />);
    await waitFor(() => expect(mockedGetCatalogWork).toHaveBeenCalledTimes(1));

    rerender(<Harness book={BOOK_B} />);
    await waitFor(() => expect(mockedGetCatalogWork).toHaveBeenCalledTimes(2));

    resolveSecond(WORK_B);
    expect(
      await screen.findByRole("heading", { name: WORK_B.title }),
    ).toBeInTheDocument();

    resolveFirst(WORK_A);

    await waitFor(() => {
      expect(
        screen.queryByText(WORK_A.title),
      ).not.toBeInTheDocument();
    });
  });
});
