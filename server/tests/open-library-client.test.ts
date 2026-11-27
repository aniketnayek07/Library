import { describe, expect, it, vi } from "vitest";

import {
  createOpenLibraryClient,
  type OpenLibraryHttpClient,
} from "../src/services/open-library.client.js";

function setup() {
  const get = vi.fn();
  const client = createOpenLibraryClient({
    httpClient: { get } as unknown as OpenLibraryHttpClient,
    maxRetries: 0,
    sleep: async () => undefined,
  });

  return { get, client };
}

describe("Open Library HTTP client", () => {
  it("requests only the required fields with offset pagination", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: {
        numFound: 1,
        start: 5,
        docs: [
          {
            key: "/works/OL1W",
            title: "A Book",
            author_name: ["An Author"],
          },
        ],
      },
    });

    const result = await client.search({
      query: "harry potter",
      page: 2,
      pageSize: 5,
    });

    expect(result.numFound).toBe(1);
    expect(result.docs).toHaveLength(1);
    expect(get).toHaveBeenCalledWith(
      "/search.json",
      expect.objectContaining({
        params: {
          q: "harry potter",
          offset: 5,
          limit: 5,
          fields:
            "key,title,author_name,author_key,cover_i,first_publish_year,isbn,edition_key,subject",
        },
        timeout: 7000,
      }),
    );
  });

  it("validates and returns work details", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: {
        key: "/works/OL1W",
        title: "A Work",
        authors: [{ author: { key: "/authors/OL1A" } }],
      },
    });

    const work = await client.getWork("OL1W");

    expect(work.title).toBe("A Work");
    expect(get).toHaveBeenCalledWith(
      "/works/OL1W.json",
      expect.objectContaining({ timeout: 7000 }),
    );
  });

  it("returns null for a missing author", async () => {
    const { get, client } = setup();

    get.mockRejectedValue({ response: { status: 404 } });

    await expect(client.getAuthor("OL404A")).resolves.toBeNull();
    expect(get).toHaveBeenCalledWith(
      "/authors/OL404A.json",
      expect.objectContaining({ timeout: 3000 }),
    );
  });

  it("resolves an author name", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: {
        key: "/authors/OL1A",
        name: "J. K. Rowling",
      },
    });

    await expect(client.getAuthor("OL1A")).resolves.toBe("J. K. Rowling");
  });

  it("maps timeouts to 504", async () => {
    const { get, client } = setup();

    get.mockRejectedValue({ code: "ECONNABORTED" });

    await expect(
      client.search({ query: "harry", page: 1, pageSize: 10 }),
    ).rejects.toMatchObject({
      statusCode: 504,
      code: "CATALOG_TIMEOUT",
    });
  });

  it("maps rate limiting to 503", async () => {
    const { get, client } = setup();

    get.mockRejectedValue({ response: { status: 429 } });

    await expect(
      client.search({ query: "harry", page: 1, pageSize: 10 }),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "CATALOG_RATE_LIMITED",
    });
  });

  it("maps upstream failures to 502", async () => {
    const { get, client } = setup();

    get.mockRejectedValue({ response: { status: 500 } });

    await expect(
      client.search({ query: "harry", page: 1, pageSize: 10 }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "CATALOG_UNAVAILABLE",
    });
  });

  it("maps a missing work to 404", async () => {
    const { get, client } = setup();

    get.mockRejectedValue({ response: { status: 404 } });

    await expect(client.getWork("OL404W")).rejects.toMatchObject({
      statusCode: 404,
      code: "CATALOG_WORK_NOT_FOUND",
    });
  });

  it("rejects a malformed search response", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: {
        docs: [],
      },
    });

    await expect(
      client.search({ query: "harry", page: 1, pageSize: 10 }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "CATALOG_INVALID_RESPONSE",
    });
  });

  it("rejects non-JSON external data", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: "<html>not json</html>",
    });

    await expect(
      client.search({ query: "harry", page: 1, pageSize: 10 }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "CATALOG_INVALID_RESPONSE",
    });
  });

  it("rejects a malformed work response", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: {
        title: 42,
      },
    });

    await expect(client.getWork("OL1W")).rejects.toMatchObject({
      statusCode: 502,
      code: "CATALOG_INVALID_RESPONSE",
    });
  });

  it("rejects a malformed author response", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: [],
    });

    await expect(client.getAuthor("OL1A")).rejects.toMatchObject({
      statusCode: 502,
      code: "CATALOG_INVALID_RESPONSE",
    });
  });

  it("retries a transient upstream failure", async () => {
    const get = vi
      .fn()
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockResolvedValueOnce({
        data: { numFound: 0, docs: [] },
      });
    const sleep = vi.fn(async () => undefined);
    const client = createOpenLibraryClient({
      httpClient: { get } as unknown as OpenLibraryHttpClient,
      maxRetries: 1,
      sleep,
      random: () => 0.5,
    });

    await expect(
      client.search({ query: "harry", page: 1, pageSize: 10 }),
    ).resolves.toMatchObject({ numFound: 0 });
    expect(get).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it("honours Retry-After for a 429 response", async () => {
    const get = vi
      .fn()
      .mockRejectedValueOnce({
        response: {
          status: 429,
          headers: { "retry-after": "1" },
        },
      })
      .mockResolvedValueOnce({
        data: { numFound: 0, docs: [] },
      });
    const sleep = vi.fn(async () => undefined);
    const client = createOpenLibraryClient({
      httpClient: { get } as unknown as OpenLibraryHttpClient,
      maxRetries: 1,
      sleep,
    });

    await expect(
      client.search({ query: "harry", page: 1, pageSize: 10 }),
    ).resolves.toMatchObject({ numFound: 0 });
    expect(get).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(1_000);
  });

  it("fetches and validates work editions", async () => {
    const { get, client } = setup();

    get.mockResolvedValue({
      data: {
        size: 2,
        entries: [
          {
            key: "/books/OL123M",
            title: "A Book",
            number_of_pages: 223,
            publishers: ["A Publisher"],
            publish_date: "1997",
            isbn_10: ["0747532699"],
            isbn_13: ["9780747532699"],
            languages: [{ key: "/languages/eng" }],
            works: [{ key: "/works/OL1W" }],
          },
          { key: "not-an-edition" },
        ],
      },
    });

    await expect(client.getEditions("OL1W")).resolves.toEqual([
      expect.objectContaining({
        key: "/books/OL123M",
        number_of_pages: 223,
        isbn_13: ["9780747532699"],
      }),
    ]);
    expect(get).toHaveBeenCalledWith(
      "/works/OL1W/editions.json",
      expect.objectContaining({
        params: { limit: 50, offset: 0 },
      }),
    );
  });

  it("does not retry a 404 response", async () => {
    const get = vi.fn().mockRejectedValue({ response: { status: 404 } });
    const client = createOpenLibraryClient({
      httpClient: { get } as unknown as OpenLibraryHttpClient,
      maxRetries: 1,
      sleep: async () => undefined,
    });

    await expect(client.getWork("OL404W")).rejects.toMatchObject({
      statusCode: 404,
      code: "CATALOG_WORK_NOT_FOUND",
    });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("does not retry when Retry-After exceeds the remaining budget", async () => {
    const get = vi.fn().mockRejectedValue({
      response: {
        status: 429,
        headers: { "retry-after": "10" },
      },
    });
    const sleep = vi.fn(async () => undefined);
    const client = createOpenLibraryClient({
      httpClient: { get } as unknown as OpenLibraryHttpClient,
      maxRetries: 1,
      authorBudgetMs: 100,
      sleep,
    });

    await expect(client.getAuthor("OL1A")).rejects.toMatchObject({
      statusCode: 503,
      code: "CATALOG_RATE_LIMITED",
    });
    expect(get).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("enforces the overall request budget", async () => {
    const get = vi.fn(() => new Promise(() => undefined));
    const client = createOpenLibraryClient({
      httpClient: { get } as unknown as OpenLibraryHttpClient,
      workBudgetMs: 25,
      timeoutMs: 25,
      maxRetries: 0,
    });

    await expect(client.getWork("OL1W")).rejects.toMatchObject({
      statusCode: 504,
      code: "CATALOG_TIMEOUT",
    });
  });
});
