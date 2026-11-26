import { describe, expect, it, vi } from "vitest";

import {
  createOpenLibraryClient,
  type OpenLibraryHttpClient,
} from "../src/services/open-library.client.js";

function setup() {
  const get = vi.fn();
  const client = createOpenLibraryClient({
    httpClient: { get } as unknown as OpenLibraryHttpClient,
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
    expect(get).toHaveBeenCalledWith("/search.json", {
      params: {
        q: "harry potter",
        offset: 5,
        limit: 5,
        fields:
          "key,title,author_name,author_key,cover_i,first_publish_year,isbn,subject",
      },
    });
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
    expect(get).toHaveBeenCalledWith("/works/OL1W.json");
  });

  it("returns null for a missing author", async () => {
    const { get, client } = setup();

    get.mockRejectedValue({ response: { status: 404 } });

    await expect(client.getAuthor("OL404A")).resolves.toBeNull();
    expect(get).toHaveBeenCalledWith("/authors/OL404A.json");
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
});
