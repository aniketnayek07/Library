import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogBook, CatalogSearchData } from "@foxglove/shared";

import { ExplorePage } from "@/components/explore/ExplorePage";
import { searchCatalog } from "@/lib/api";
import { clearCatalogSearchCache } from "@/lib/catalog-search-cache";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    searchCatalog: vi.fn(),
  };
});

vi.mock("@/context/reading-log-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/context/reading-log-context")>();
  return {
    ...actual,
    useReadingLog: () => ({
      books: [],
      refreshBooks: vi.fn(),
      markRecentlyAdded: vi.fn(),
    }),
  };
});

const mockedSearchCatalog = vi.mocked(searchCatalog);

function book(id: string, title: string): CatalogBook {
  return {
    workKey: `/works/${id}`,
    title,
    authors: ["A. Reader"],
    publicationYear: 2000,
    coverId: null,
    coverUrl: null,
    isbn: null,
    subjects: ["Fiction"],
    openLibraryUrl: `https://openlibrary.org/works/${id}`,
  };
}

const INITIAL_BOOK = book("OL1W", "Initial Book");
const HOBBIT = book("OL2W", "The Hobbit");
const DUNE = book("OL3W", "Dune");
const EARTHSEA = book("OL4W", "A Wizard of Earthsea");
const MIDDLEMARCH = book("OL5W", "Middlemarch");

function searchData(
  results: CatalogBook[],
  query: string,
  totalResults = results.length,
): CatalogSearchData {
  return {
    query,
    page: 1,
    pageSize: 10,
    totalResults,
    totalPages: Math.ceil(totalResults / 10),
    results,
  };
}

function mockCatalogue() {
  mockedSearchCatalog.mockImplementation(async ({ query }) => {
    if (query === "classic literature") {
      return searchData([INITIAL_BOOK], query, 1);
    }
    if (query === "The Hobbit") return searchData([HOBBIT], query, 1);
    if (query === "Ursula K. Le Guin") {
      return searchData([EARTHSEA], query, 1);
    }
    if (query === "Middlemarch") {
      return searchData([MIDDLEMARCH], query, 1);
    }
    if (query === "Dune") return searchData([DUNE], query, 111);
    if (query === "subject:fiction") {
      return searchData([DUNE], query, 111);
    }
    if (query === "subject:fiction Dune") {
      return searchData([DUNE], query, 111);
    }
    if (query.includes("no such book")) {
      return searchData([], query, 0);
    }
    return searchData([INITIAL_BOOK], query, 1);
  });
}

async function renderExplore() {
  render(<ExplorePage />);
  await screen.findByRole("heading", { name: "Initial Book" });
}

beforeEach(() => {
  mockedSearchCatalog.mockReset();
  clearCatalogSearchCache();
  mockCatalogue();
});

describe("Explore search integration", () => {
  it("shows immediate feedback and renders debounced title results", async () => {
    const user = userEvent.setup();
    await renderExplore();
    mockedSearchCatalog.mockClear();

    const input = screen.getByRole("searchbox", {
      name: /Search the catalogue by title, author, or subject/i,
    });

    fireEvent.change(input, { target: { value: "The Hobbit" } });

    expect(
      screen.getByText("Searching the Open Library catalogue…"),
    ).toBeInTheDocument();

    await waitFor(
      () => {
        expect(mockedSearchCatalog).toHaveBeenCalledWith(
          expect.objectContaining({
            query: "The Hobbit",
            page: 1,
            limit: 10,
          }),
        );
      },
      { timeout: 1_500 },
    );

    expect(
      await screen.findByRole("heading", { name: "The Hobbit" }),
    ).toBeInTheDocument();
    expect(
      document.getElementById("catalogue-search-note"),
    ).toHaveTextContent("1 result for “The Hobbit”.");

    await user.click(screen.getByRole("button", { name: "View results" }));
  });

  it("submits an author search from the form", async () => {
    await renderExplore();
    mockedSearchCatalog.mockClear();

    const input = screen.getByRole("searchbox", {
      name: /Search the catalogue by title, author, or subject/i,
    });

    fireEvent.change(input, { target: { value: "Ursula K. Le Guin" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({
          query: "Ursula K. Le Guin",
          page: 1,
        }),
      );
    });

    expect(
      await screen.findByRole("heading", { name: "A Wizard of Earthsea" }),
    ).toBeInTheDocument();
  });

  it("clears the query and restores the default catalogue", async () => {
    const user = userEvent.setup();
    await renderExplore();
    mockedSearchCatalog.mockClear();

    const input = screen.getByRole("searchbox", {
      name: /Search the catalogue by title, author, or subject/i,
    });

    fireEvent.change(input, { target: { value: "Dune" } });
    await screen.findByRole("heading", { name: "Dune" });
    mockedSearchCatalog.mockClear();

    await user.click(screen.getByRole("button", { name: "Clear search" }));

    expect(
      await screen.findByRole("heading", { name: "Initial Book" }),
    ).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(mockedSearchCatalog).not.toHaveBeenCalled();
  });

  it("shows empty results next to the search field", async () => {
    await renderExplore();

    const input = screen.getByRole("searchbox", {
      name: /Search the catalogue by title, author, or subject/i,
    });

    fireEvent.change(input, {
      target: { value: "no such book anywhere" },
    });

    expect(
      await screen.findByText("No results for “no such book anywhere”."),
    ).toBeInTheDocument();
  });

  it("shows an inline API error and retries successfully", async () => {
    const user = userEvent.setup();
    await renderExplore();
    mockedSearchCatalog.mockRejectedValueOnce(
      new Error("The catalogue is temporarily unavailable."),
    );

    const input = screen.getByRole("searchbox", {
      name: /Search the catalogue by title, author, or subject/i,
    });

    fireEvent.change(input, { target: { value: "Middlemarch" } });

    const note = document.getElementById("catalogue-search-note") as HTMLElement;
    await waitFor(() => {
      expect(
        within(note).getByText("The catalogue is temporarily unavailable."),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Retry search" }));

    expect(
      await screen.findByRole("heading", { name: "Middlemarch" }),
    ).toBeInTheDocument();
  });

  it("combines a typed query with the category filter", async () => {
    const user = userEvent.setup();
    await renderExplore();
    mockedSearchCatalog.mockClear();

    await user.click(screen.getByRole("button", { name: "Fiction" }));

    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({ query: "subject:fiction", page: 1 }),
      );
    });
    await screen.findByRole("heading", { name: "Dune" });

    mockedSearchCatalog.mockClear();

    const input = screen.getByRole("searchbox", {
      name: /Search the catalogue by title, author, or subject/i,
    });
    fireEvent.change(input, { target: { value: "Dune" } });

    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({
          query: "subject:fiction Dune",
          page: 1,
        }),
      );
    });

    await waitFor(() => {
      expect(
        document.getElementById("catalogue-search-note"),
      ).toHaveTextContent("111 results for “Dune” in Fiction.");
    });
  });
});
