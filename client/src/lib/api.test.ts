import { describe, expect, it, vi } from "vitest";

import {
  addBookToShelf,
  apiClient,
  getBook,
  getBooks,
  getCatalogWork,
  getVideoProgress,
  searchCatalog,
  updateBookProgress,
  updateBookStatus,
  updateVideoProgress,
} from "@/lib/api";
import { makeApiBook } from "@/test/fixtures";

const BOOK = makeApiBook({
  id: "the-hobbit",
  title: "The Hobbit",
  totalPages: 310,
  currentPage: 223,
});

const UPDATED_BOOK = {
  ...BOOK,
  currentPage: 30,
  updatedAt: "2026-11-24T12:00:00.000Z",
};

describe("books API client", () => {
  it("fetches and validates the book list", async () => {
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: { data: [BOOK] } } as never);

    await expect(getBooks()).resolves.toEqual([BOOK]);
    expect(get).toHaveBeenCalledWith("/books");
  });

  it("fetches and validates a single book by id", async () => {
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: { data: BOOK } } as never);

    await expect(getBook("the-hobbit")).resolves.toEqual(BOOK);
    expect(get).toHaveBeenCalledWith("/books/the-hobbit");
  });

  it("sends page progress and validates the returned book", async () => {
    const put = vi
      .spyOn(apiClient, "put")
      .mockResolvedValue({ data: { data: UPDATED_BOOK } } as never);

    await expect(updateBookProgress("the-hobbit", 30)).resolves.toEqual(
      UPDATED_BOOK,
    );
    expect(put).toHaveBeenCalledWith("/books/the-hobbit/progress", {
      page: 30,
    });
  });

  it("sends read status and validates the returned book", async () => {
    const finished = {
      ...BOOK,
      currentPage: 310,
      isRead: true,
      finishedOn: "2026-11-24",
    };
    const put = vi
      .spyOn(apiClient, "put")
      .mockResolvedValue({ data: { data: finished } } as never);

    await expect(updateBookStatus("the-hobbit", true)).resolves.toEqual(
      finished,
    );
    expect(put).toHaveBeenCalledWith("/books/the-hobbit", { isRead: true });
  });

  it("surfaces the shared error envelope from the API", async () => {
    vi.spyOn(apiClient, "put").mockRejectedValue({
      isAxiosError: true,
      response: {
        data: {
          error: {
            code: "PAGE_OUT_OF_RANGE",
            message: "Page must be between 0 and 310.",
          },
        },
      },
    });

    await expect(updateBookProgress("the-hobbit", 400)).rejects.toMatchObject({
      code: "PAGE_OUT_OF_RANGE",
      message: "Page must be between 0 and 310.",
    });
  });

  it("gives a friendly message when the API is unreachable", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue({
      isAxiosError: true,
      code: "ERR_NETWORK",
    });

    await expect(getBooks()).rejects.toMatchObject({
      code: "NETWORK_ERROR",
      message: expect.stringContaining("server is unreachable"),
    });
  });

  it("distinguishes an API client timeout from an unreachable server", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue({
      isAxiosError: true,
      code: "ECONNABORTED",
    });

    await expect(getBooks()).rejects.toMatchObject({
      code: "API_TIMEOUT",
      message: expect.stringContaining("took too long"),
    });
  });

  it("rejects a response that breaks the shared book contract", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        data: [{ ...BOOK, currentPage: 999 }],
      },
    } as never);

    await expect(getBooks()).rejects.toMatchObject({
      code: "UNEXPECTED_RESPONSE",
    });
  });

  it("fetches and validates the saved video position", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        data: {
          playbackTime: 12.5,
          updatedAt: "2026-11-24T12:00:00.000Z",
        },
      },
    } as never);

    await expect(getVideoProgress()).resolves.toEqual({
      playbackTime: 12.5,
      updatedAt: "2026-11-24T12:00:00.000Z",
    });
    expect(get).toHaveBeenCalledWith("/video/progress");
  });

  it("saves the video position and validates the response", async () => {
    const progress = {
      playbackTime: 18.25,
      updatedAt: "2026-11-24T12:30:00.000Z",
    };
    const put = vi.spyOn(apiClient, "put").mockResolvedValue({
      data: { data: progress },
    } as never);

    await expect(updateVideoProgress(18.25)).resolves.toEqual(progress);
    expect(put).toHaveBeenCalledWith("/video/progress", {
      playbackTime: 18.25,
    });
  });

  it("rejects a video response that breaks the shared contract", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        data: {
          playbackTime: -1,
          updatedAt: null,
        },
      },
    } as never);

    await expect(getVideoProgress()).rejects.toMatchObject({
      code: "UNEXPECTED_RESPONSE",
    });
  });

  it("searches the catalogue with page metadata and validates the response", async () => {
    const catalogBook = {
      workKey: "/works/OL123W",
      title: "A Catalogue Book",
      authors: ["A. Reader"],
      publicationYear: 2001,
      coverId: 123,
      coverUrl: "https://covers.openlibrary.org/b/id/123-M.jpg",
      isbn: null,
      subjects: ["Fiction"],
      openLibraryUrl: "https://openlibrary.org/works/OL123W",
    };
    const catalogData = {
      query: "subject:fiction tolkien",
      page: 2,
      pageSize: 10,
      totalResults: 21,
      totalPages: 3,
      results: [catalogBook],
    };
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: { data: catalogData } } as never);

    await expect(
      searchCatalog({ query: "subject:fiction tolkien", page: 2, limit: 10 }),
    ).resolves.toEqual(catalogData);
    expect(get).toHaveBeenCalledWith("/catalog/search", {
      params: { q: "subject:fiction tolkien", page: 2, limit: 10 },
      signal: undefined,
      timeout: 35_000,
    });
  });

  it("preserves the structured Open Library timeout response", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue({
      isAxiosError: true,
      response: {
        data: {
          error: {
            code: "CATALOG_TIMEOUT",
            message: "Open Library took too long to respond. Please try again.",
          },
        },
      },
    });

    await expect(
      searchCatalog({ query: "tolkien" }),
    ).rejects.toMatchObject({
      code: "CATALOG_TIMEOUT",
      message: "Open Library took too long to respond. Please try again.",
    });
  });

  it("preserves the structured Open Library rate-limit response", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue({
      isAxiosError: true,
      response: {
        data: {
          error: {
            code: "CATALOG_RATE_LIMITED",
            message: "Open Library is rate-limiting requests. Please try again shortly.",
          },
        },
      },
    });

    await expect(
      searchCatalog({ query: "tolkien" }),
    ).rejects.toMatchObject({
      code: "CATALOG_RATE_LIMITED",
      message: "Open Library is rate-limiting requests. Please try again shortly.",
    });
  });

  it("adds a catalogue book with the existing request contract", async () => {
    const added = makeApiBook({
      id: "lib-added",
      title: "The Left Hand of Darkness",
      author: "Ursula K. Le Guin",
      catalogWorkKey: "/works/OL700W",
      totalPages: 223,
    });
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: { data: added } } as never);

    await expect(
      addBookToShelf({
        workKey: "/works/OL700W",
        category: "Fiction",
        isbn: "9780441478125",
        editionKey: "/books/OL700M",
      }),
    ).resolves.toEqual(added);
    expect(post).toHaveBeenCalledWith(
      "/books",
      {
        workKey: "/works/OL700W",
        category: "Fiction",
        isbn: "9780441478125",
        editionKey: "/books/OL700M",
      },
      { timeout: 35_000 },
    );
  });

  it("preserves the duplicate-book error on add", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: {
        data: {
          error: {
            code: "BOOK_ALREADY_EXISTS",
            message: "This book is already in the library.",
          },
        },
      },
    });

    await expect(
      addBookToShelf({
        workKey: "/works/OL700W",
        category: "Fiction",
      }),
    ).rejects.toMatchObject({
      code: "BOOK_ALREADY_EXISTS",
      message: "This book is already in the library.",
    });
  });

  it("fetches and validates an individual catalogue work", async () => {
    const work = {
      workKey: "/works/OL123W",
      title: "A Catalogue Book",
      description: "A full description.",
      authors: ["A. Reader"],
      publicationYear: 2001,
      coverId: null,
      coverUrl: null,
      subjects: ["Fiction"],
      openLibraryUrl: "https://openlibrary.org/works/OL123W",
      editionKey: null,
      pageCount: null,
      publisher: null,
      publishedDate: null,
      isbn10: null,
      isbn13: null,
      language: null,
    };
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: { data: work } } as never);

    await expect(
      getCatalogWork("/works/OL123W", undefined, "9780747532699"),
    ).resolves.toEqual(work);
    expect(get).toHaveBeenCalledWith(
      "/catalog/book/%2Fworks%2FOL123W",
      {
        params: { isbn: "9780747532699" },
        signal: undefined,
        timeout: 35_000,
      },
    );
  });

  it("rejects a catalogue response with inconsistent pagination", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        data: {
          query: "classic literature",
          page: 1,
          pageSize: 10,
          totalResults: 25,
          totalPages: 1,
          results: [],
        },
      },
    } as never);

    await expect(
      searchCatalog({ query: "classic literature" }),
    ).rejects.toMatchObject({
      code: "UNEXPECTED_RESPONSE",
    });
  });
});
