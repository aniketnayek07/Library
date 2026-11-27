import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogBook } from "@foxglove/shared";

import { ExplorePage } from "@/components/explore/ExplorePage";
import { getCatalogWork } from "@/lib/api";

const { hookState, shelfState } = vi.hoisted(() => ({
  hookState: {
    current: {} as Record<string, unknown>,
  },
  shelfState: {
    current: [] as Array<{
      catalogWorkKey?: string | null;
      isbn10?: string | null;
      isbn13?: string | null;
      editionKey?: string | null;
      title?: string;
      author?: string;
    }>,
  },
}));

vi.mock("@/hooks/use-catalog-search", () => ({
  useCatalogSearch: () => hookState.current,
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    getCatalogWork: vi.fn(),
  };
});

vi.mock("@/context/reading-log-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/context/reading-log-context")>();
  return {
    ...actual,
    useReadingLog: () => ({
      books: shelfState.current,
      refreshBooks: vi.fn(),
      markRecentlyAdded: vi.fn(),
    }),
  };
});

const mockedGetCatalogWork = vi.mocked(getCatalogWork);

const BOOK: CatalogBook = {
  workKey: "/works/OL123W",
  title: "A Catalogue Book",
  authors: ["A. Reader"],
  publicationYear: 2001,
  coverId: null,
  coverUrl: null,
  isbn: null,
  subjects: ["Fiction"],
  openLibraryUrl: "https://openlibrary.org/works/OL123W",
};

function baseState() {
  return {
    inputQuery: "",
    setInputQuery: vi.fn(),
    activeQuery: "",
    category: "all",
    page: 1,
    books: [] as CatalogBook[],
    totalResults: 0,
    totalPages: 0,
    status: "success",
    error: null as string | null,
    isLoadingMore: false,
    loadMoreError: null as string | null,
    hasMore: false,
    submit: vi.fn(),
    clear: vi.fn(),
    changeCategory: vi.fn(),
    retry: vi.fn(),
    loadMore: vi.fn(),
  };
}

beforeEach(() => {
  hookState.current = baseState();
  shelfState.current = [];
  mockedGetCatalogWork.mockReset();
});

describe("ExplorePage", () => {
  it("renders the hero, search, filters, catalogue empty state, and pagination shell", () => {
    render(<ExplorePage />);

    expect(
      screen.getByRole("heading", { name: /a wider library/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("search")).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: /filter catalogue by category/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /no books found in the catalogue/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: /catalogue pagination/i }),
    ).toHaveTextContent("Pagination will appear when catalogue results arrive.");
  });

  it("hides catalogue results already present on My Shelf", () => {
    hookState.current = {
      ...baseState(),
      books: [BOOK],
      totalResults: 1,
      totalPages: 1,
    };
    shelfState.current = [{ catalogWorkKey: BOOK.workKey }];

    render(<ExplorePage />);

    expect(
      screen.queryByRole("heading", { name: BOOK.title }),
    ).not.toBeInTheDocument();
  });

  it("hides catalogue results matched to My Shelf by ISBN", () => {
    const catalogBook = { ...BOOK, isbn: "9780441478125" };
    hookState.current = {
      ...baseState(),
      books: [catalogBook],
      totalResults: 1,
      totalPages: 1,
    };
    shelfState.current = [{ catalogWorkKey: null, isbn13: "9780441478125" }];

    render(<ExplorePage />);

    expect(
      screen.queryByRole("heading", { name: BOOK.title }),
    ).not.toBeInTheDocument();
  });

  it("shows catalogue skeletons while the initial request runs", () => {
    hookState.current = {
      ...baseState(),
      status: "loading",
    };

    render(<ExplorePage />);

    expect(screen.getByText("Loading catalogue results…")).toBeInTheDocument();
  });

  it("shows an API error and calls retry", async () => {
    const state = {
      ...baseState(),
      status: "error",
      error: "The Open Library catalogue is temporarily unavailable.",
    };
    hookState.current = state;
    const user = userEvent.setup();

    render(<ExplorePage />);

    expect(
      screen.getByRole("heading", {
        name: /the catalogue is out of reach/i,
      }),
    ).toBeInTheDocument();
    const catalogue = document.getElementById("catalogue") as HTMLElement;
    expect(
      within(catalogue).getByText(
        /open library catalogue is temporarily unavailable/i,
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(state.retry).toHaveBeenCalledTimes(1);
  });

  it("renders results and requests more pages", async () => {
    const state = {
      ...baseState(),
      books: [BOOK],
      totalResults: 25,
      totalPages: 3,
      hasMore: true,
    };
    hookState.current = state;
    const user = userEvent.setup();

    render(<ExplorePage />);

    expect(
      screen.getByRole("heading", { name: "A Catalogue Book" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: /catalogue pagination/i }),
    ).toHaveTextContent("Showing 1 of 25 results · Page 1 of 3");

    await user.click(
      screen.getByRole("button", { name: /load more books/i }),
    );
    expect(state.loadMore).toHaveBeenCalledTimes(1);
  });

  it("passes search and category changes to the catalogue hook", async () => {
    const state = {
      ...baseState(),
      inputQuery: "tolkien",
    };
    hookState.current = state;
    const user = userEvent.setup();

    render(<ExplorePage />);

    await user.click(screen.getByRole("button", { name: /^search$/i }));
    expect(state.submit).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Fiction" }));
    expect(state.changeCategory).toHaveBeenCalledWith("fiction");
  });

  it("clears the search input without submitting", async () => {
    const state = {
      ...baseState(),
      inputQuery: "tolkien",
    };
    hookState.current = state;
    const user = userEvent.setup();

    render(<ExplorePage />);

    await user.click(screen.getByRole("button", { name: /clear search/i }));
    expect(state.setInputQuery).toHaveBeenCalledWith("");
  });

  it("opens and fetches details from a catalogue card", async () => {
    hookState.current = {
      ...baseState(),
      books: [BOOK],
      totalResults: 1,
      totalPages: 1,
    };
    mockedGetCatalogWork.mockResolvedValue({
      workKey: BOOK.workKey,
      title: BOOK.title,
      description: "Fetched work details.",
      authors: BOOK.authors,
      publicationYear: BOOK.publicationYear,
      coverId: null,
      coverUrl: null,
      subjects: BOOK.subjects,
      openLibraryUrl: BOOK.openLibraryUrl,
      editionKey: null,
      pageCount: null,
      publisher: null,
      publishedDate: null,
      isbn10: null,
      isbn13: null,
      language: null,
    });
    const user = userEvent.setup();

    render(<ExplorePage />);

    await user.click(
      screen.getByRole("button", { name: /^view details$/i }),
    );

    const dialog = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(
        within(dialog).getByText("Fetched work details."),
      ).toBeInTheDocument();
    });
    expect(mockedGetCatalogWork).toHaveBeenCalledWith(
      BOOK.workKey,
      expect.any(AbortSignal),
      BOOK.isbn,
    );
  });
});
