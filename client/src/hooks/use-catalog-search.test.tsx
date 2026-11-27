import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogBook, CatalogSearchData } from "@foxglove/shared";

import { useCatalogSearch } from "@/hooks/use-catalog-search";
import { searchCatalog } from "@/lib/api";
import { clearCatalogSearchCache } from "@/lib/catalog-search-cache";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    searchCatalog: vi.fn(),
  };
});

const mockedSearchCatalog = vi.mocked(searchCatalog);

function catalogBook(id: number, title: string): CatalogBook {
  return {
    workKey: `/works/OL${id}W`,
    title,
    authors: ["A. Reader"],
    publicationYear: 2000 + id,
    coverId: null,
    coverUrl: null,
    isbn: null,
    subjects: ["Fiction"],
    openLibraryUrl: `https://openlibrary.org/works/OL${id}W`,
  };
}

function searchData(
  results: CatalogBook[],
  page = 1,
  totalResults = results.length,
): CatalogSearchData {
  return {
    query: "test query",
    page,
    pageSize: 10,
    totalResults,
    totalPages: Math.ceil(totalResults / 10),
    results,
  };
}

beforeEach(() => {
  mockedSearchCatalog.mockReset();
  clearCatalogSearchCache();
});

describe("useCatalogSearch", () => {
  it("loads an initial selection of real catalogue data", async () => {
    mockedSearchCatalog.mockResolvedValue(
      searchData([catalogBook(1, "First Book"), catalogBook(2, "Second Book")]),
    );

    const { result } = renderHook(() => useCatalogSearch());

    expect(result.current.status).toBe("loading");

    await waitFor(() => {
      expect(result.current.status).toBe("success");
    });

    expect(mockedSearchCatalog).toHaveBeenCalledWith(
      expect.objectContaining({
        query: "classic literature",
        page: 1,
        limit: 10,
      }),
    );
    expect(result.current.books.map((book) => book.title)).toEqual([
      "First Book",
      "Second Book",
    ]);
  });

  it("reuses cached results when the hook is remounted", async () => {
    mockedSearchCatalog.mockResolvedValue(
      searchData([catalogBook(1, "Cached Book")]),
    );

    const first = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(first.result.current.status).toBe("success"));
    first.unmount();

    const second = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(second.result.current.status).toBe("success"));

    expect(mockedSearchCatalog).toHaveBeenCalledTimes(1);
    expect(second.result.current.books.map((book) => book.title)).toEqual([
      "Cached Book",
    ]);
  });

  it("debounces input changes before requesting results", async () => {
    mockedSearchCatalog.mockResolvedValue(searchData([catalogBook(1, "First")]));

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));
    mockedSearchCatalog.mockClear();
    mockedSearchCatalog.mockResolvedValue(
      searchData([catalogBook(2, "Tolkien Result")]),
    );

    act(() => result.current.setInputQuery("tolkien"));

    expect(mockedSearchCatalog).not.toHaveBeenCalled();

    await waitFor(
      () => {
        expect(mockedSearchCatalog).toHaveBeenCalledWith(
          expect.objectContaining({ query: "tolkien", page: 1 }),
        );
      },
      { timeout: 1_500 },
    );
  });

  it("submits immediately and resets pagination", async () => {
    mockedSearchCatalog.mockResolvedValue(searchData([catalogBook(1, "First")]));

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));
    mockedSearchCatalog.mockClear();

    act(() => result.current.setInputQuery("dune"));
    await waitFor(() => expect(result.current.inputQuery).toBe("dune"));

    act(() => result.current.submit());

    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({ query: "dune", page: 1 }),
      );
    });
  });

  it("uses Open Library subject queries for category filters", async () => {
    mockedSearchCatalog.mockResolvedValue(searchData([catalogBook(1, "First")]));

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));
    mockedSearchCatalog.mockClear();

    act(() => result.current.changeCategory("fiction"));

    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({ query: "subject:fiction", page: 1 }),
      );
    });

    act(() => result.current.setInputQuery("tolkien"));
    await waitFor(() => expect(result.current.inputQuery).toBe("tolkien"));

    act(() => result.current.submit());
    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({
          query: "subject:fiction tolkien",
          page: 1,
        }),
      );
    });
  });

  it("clears search and filters back to the initial catalogue selection", async () => {
    mockedSearchCatalog.mockResolvedValue(searchData([catalogBook(1, "First")]));

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));

    act(() => result.current.setInputQuery("tolkien"));
    await waitFor(() => expect(result.current.inputQuery).toBe("tolkien"));

    act(() => result.current.submit());
    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({ query: "tolkien" }),
      );
    });

    mockedSearchCatalog.mockClear();

    act(() => result.current.clear());

    await waitFor(() => {
      expect(mockedSearchCatalog).toHaveBeenCalledWith(
        expect.objectContaining({ query: "classic literature", page: 1 }),
      );
    });
    expect(result.current.category).toBe("all");
    expect(result.current.inputQuery).toBe("");
  });

  it("appends pages and removes duplicate work keys", async () => {
    const first = catalogBook(1, "First");
    const second = catalogBook(2, "Second");
    const third = catalogBook(3, "Third");

    mockedSearchCatalog
      .mockResolvedValueOnce(searchData([first, second], 1, 25))
      .mockResolvedValueOnce(searchData([second, third], 2, 25));

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));

    act(() => result.current.loadMore());

    await waitFor(() => {
      expect(result.current.page).toBe(2);
      expect(result.current.books.map((book) => book.workKey)).toEqual([
        first.workKey,
        second.workKey,
        third.workKey,
      ]);
    });
    expect(result.current.hasMore).toBe(true);
  });

  it("keeps existing books when loading more fails, then retries", async () => {
    const first = catalogBook(1, "First");
    const second = catalogBook(2, "Second");

    mockedSearchCatalog
      .mockResolvedValueOnce(searchData([first], 1, 25))
      .mockRejectedValueOnce(new Error("The catalogue is unavailable."))
      .mockResolvedValueOnce(searchData([second], 2, 25));

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));

    act(() => result.current.loadMore());

    await waitFor(() => {
      expect(result.current.loadMoreError).toContain("unavailable");
    });
    expect(result.current.books.map((book) => book.title)).toEqual(["First"]);

    act(() => result.current.retry());

    await waitFor(() => {
      expect(result.current.books.map((book) => book.title)).toEqual([
        "First",
        "Second",
      ]);
    });
  });

  it("aborts an in-flight search when the hook unmounts", async () => {
    let requestSignal: AbortSignal | undefined;

    mockedSearchCatalog.mockImplementation(({ signal }) => {
      requestSignal = signal;
      return new Promise<CatalogSearchData>(() => undefined);
    });

    const { unmount } = renderHook(() => useCatalogSearch());

    await waitFor(() => expect(requestSignal).toBeDefined());
    unmount();

    expect(requestSignal?.aborted).toBe(true);
  });

  it("ignores an older response that resolves after a newer search", async () => {
    const first = catalogBook(1, "Old Result");
    const second = catalogBook(2, "New Result");
    let resolveFirst!: (value: CatalogSearchData) => void;

    mockedSearchCatalog
      .mockImplementationOnce(
        () =>
          new Promise<CatalogSearchData>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(searchData([second]));

    const { result } = renderHook(() => useCatalogSearch());

    act(() => result.current.setInputQuery("new search"));

    await waitFor(
      () => {
        expect(mockedSearchCatalog).toHaveBeenCalledTimes(2);
      },
      { timeout: 1_500 },
    );
    await waitFor(() => {
      expect(result.current.books.map((book) => book.title)).toEqual([
        "New Result",
      ]);
    });

    await act(async () => {
      resolveFirst(searchData([first]));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(result.current.books.map((book) => book.title)).toEqual([
      "New Result",
    ]);
  });

  it("resets to page 1 when a new query arrives from page 2", async () => {
    const first = catalogBook(1, "First");
    const second = catalogBook(2, "Second");
    const third = catalogBook(3, "New Query Result");

    mockedSearchCatalog
      .mockResolvedValueOnce(searchData([first], 1, 25))
      .mockResolvedValueOnce(searchData([second], 2, 25));

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));

    act(() => result.current.loadMore());
    await waitFor(() => {
      expect(result.current.page).toBe(2);
      expect(result.current.books.map((entry) => entry.title)).toEqual([
        "First",
        "Second",
      ]);
    });

    mockedSearchCatalog.mockClear();
    mockedSearchCatalog.mockResolvedValueOnce(searchData([third], 1, 1));

    act(() => result.current.setInputQuery("new query"));

    await waitFor(
      () => {
        expect(mockedSearchCatalog).toHaveBeenCalledWith(
          expect.objectContaining({ query: "new query", page: 1 }),
        );
      },
      { timeout: 1_500 },
    );

    expect(mockedSearchCatalog).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(result.current.page).toBe(1);
      expect(result.current.books.map((entry) => entry.title)).toEqual([
        "New Query Result",
      ]);
      expect(result.current.totalResults).toBe(1);
    });
  });

  it("keeps previous results when a new search fails", async () => {
    mockedSearchCatalog.mockResolvedValueOnce(
      searchData([catalogBook(1, "Still Here")]),
    );

    const { result } = renderHook(() => useCatalogSearch());
    await waitFor(() => expect(result.current.status).toBe("success"));

    mockedSearchCatalog.mockRejectedValueOnce(
      new Error("The catalogue is temporarily down."),
    );
    act(() => result.current.setInputQuery("unreachable query"));

    await waitFor(
      () => {
        expect(mockedSearchCatalog).toHaveBeenCalledWith(
          expect.objectContaining({ query: "unreachable query", page: 1 }),
        );
        expect(result.current.status).toBe("error");
      },
      { timeout: 2_000 },
    );

    expect(result.current.books.map((book) => book.title)).toEqual([
      "Still Here",
    ]);
  });

  it("surfaces initial failures and retries successfully", async () => {
    mockedSearchCatalog
      .mockRejectedValueOnce(new Error("The catalogue is temporarily down."))
      .mockResolvedValueOnce(searchData([catalogBook(1, "Recovered")]));

    const { result } = renderHook(() => useCatalogSearch());

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toContain("temporarily down");

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.books.map((book) => book.title)).toEqual([
      "Recovered",
    ]);
  });
});
