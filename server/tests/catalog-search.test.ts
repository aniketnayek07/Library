import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  booksResponseSchema,
  catalogSearchResponseSchema,
} from "@foxglove/shared";

import { ApiError } from "../src/utils/api-error.js";
import {
  closeCatalogTestContext,
  createCatalogTestContext,
  type CatalogTestContext,
} from "./helpers/catalog-test-context.js";
import {
  HARRY_POTTER_DOC,
  MINIMAL_BOOK_DOC,
  SECOND_BOOK_DOC,
  makeSearchResult,
} from "./helpers/catalog-fixtures.js";
import { createFakeOpenLibraryClient } from "./helpers/fake-open-library-client.js";

const SEARCH_URL = "/api/catalog/search";

let fake: ReturnType<typeof createFakeOpenLibraryClient>;
let context: CatalogTestContext;

beforeEach(async () => {
  fake = createFakeOpenLibraryClient();
  context = await createCatalogTestContext(fake.client);
});

afterEach(async () => {
  await closeCatalogTestContext(context);
});

describe("GET /api/catalog/search", () => {
  it("normalizes a successful search response", async () => {
    fake.search.mockResolvedValue(
      makeSearchResult([HARRY_POTTER_DOC, SECOND_BOOK_DOC], 37),
    );

    const response = await request(context.app)
      .get(SEARCH_URL)
      .query({ q: "harry potter", page: "1", limit: "10" });

    expect(response.status).toBe(200);

    const parsed = catalogSearchResponseSchema.parse(response.body);
    expect(parsed.data).toMatchObject({
      query: "harry potter",
      page: 1,
      pageSize: 10,
      totalResults: 37,
      totalPages: 4,
    });
    expect(parsed.data.results).toHaveLength(2);

    expect(parsed.data.results[0]).toEqual({
      workKey: "/works/OL1W",
      title: "Harry Potter and the Philosopher's Stone",
      authors: ["J. K. Rowling"],
      publicationYear: 1997,
      coverId: 12345,
      coverUrl: "https://covers.openlibrary.org/b/id/12345-M.jpg",
      isbn: "9780747532699",
      subjects: ["Fantasy", "Magic", "Wizards"],
      openLibraryUrl: "https://openlibrary.org/works/OL1W",
    });

    expect(parsed.data.results[1]).toMatchObject({
      workKey: "/works/OL2W",
      coverId: null,
      coverUrl: null,
      isbn: null,
    });

    expect(fake.search).toHaveBeenCalledWith({
      query: "harry potter",
      page: 1,
      pageSize: 10,
    });
  });

  it("returns empty results cleanly", async () => {
    fake.search.mockResolvedValue(makeSearchResult([], 0));

    const response = await request(context.app)
      .get(SEARCH_URL)
      .query({ q: "nothing matches this" });

    expect(response.status).toBe(200);

    const parsed = catalogSearchResponseSchema.parse(response.body);
    expect(parsed.data).toMatchObject({
      totalResults: 0,
      totalPages: 0,
      results: [],
    });
  });

  it("supports author-name searches through q", async () => {
    fake.search.mockResolvedValue(makeSearchResult([HARRY_POTTER_DOC]));

    const response = await request(context.app)
      .get(SEARCH_URL)
      .query({ q: "rowling" });

    expect(response.status).toBe(200);

    const parsed = catalogSearchResponseSchema.parse(response.body);
    expect(parsed.data.query).toBe("rowling");
    expect(parsed.data.results[0].authors).toEqual(["J. K. Rowling"]);
    expect(fake.search).toHaveBeenCalledWith({
      query: "rowling",
      page: 1,
      pageSize: 10,
    });
  });

  it("supports pagination metadata", async () => {
    fake.search.mockResolvedValue(
      makeSearchResult([HARRY_POTTER_DOC], 12),
    );

    const response = await request(context.app)
      .get(SEARCH_URL)
      .query({ q: "harry", page: "2", limit: "5" });

    expect(response.status).toBe(200);

    const parsed = catalogSearchResponseSchema.parse(response.body);
    expect(parsed.data).toMatchObject({
      page: 2,
      pageSize: 5,
      totalResults: 12,
      totalPages: 3,
    });
    expect(fake.search).toHaveBeenCalledWith({
      query: "harry",
      page: 2,
      pageSize: 5,
    });
  });

  it("enforces the maximum page size of 20", async () => {
    const tooLarge = await request(context.app)
      .get(SEARCH_URL)
      .query({ q: "harry", limit: "21" });

    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.error.code).toBe("VALIDATION_ERROR");
    expect(fake.search).not.toHaveBeenCalled();

    fake.search.mockResolvedValue(makeSearchResult([HARRY_POTTER_DOC]));

    const atLimit = await request(context.app)
      .get(SEARCH_URL)
      .query({ q: "harry", limit: "20" });

    expect(atLimit.status).toBe(200);
    expect(fake.search).toHaveBeenCalledWith({
      query: "harry",
      page: 1,
      pageSize: 20,
    });
  });

  it("rejects a missing query", async () => {
    const response = await request(context.app).get(SEARCH_URL);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(fake.search).not.toHaveBeenCalled();
  });

  it("rejects invalid pagination parameters", async () => {
    const invalidQueries = [
      { q: "harry", page: "0" },
      { q: "harry", page: "abc" },
      { q: "harry", page: "1001" },
      { q: "harry", limit: "0" },
      { q: "harry", limit: "abc" },
    ];

    for (const query of invalidQueries) {
      const response = await request(context.app)
        .get(SEARCH_URL)
        .query(query);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }

    expect(fake.search).not.toHaveBeenCalled();
  });

  it("handles missing covers, authors, and other optional fields", async () => {
    fake.search.mockResolvedValue(makeSearchResult([MINIMAL_BOOK_DOC]));

    const response = await request(context.app)
      .get(SEARCH_URL)
      .query({ q: "minimal" });

    expect(response.status).toBe(200);

    const parsed = catalogSearchResponseSchema.parse(response.body);
    expect(parsed.data.results[0]).toEqual({
      workKey: "/works/OL9W",
      title: "A Book Without Extras",
      authors: [],
      publicationYear: null,
      coverId: null,
      coverUrl: null,
      isbn: null,
      subjects: [],
      openLibraryUrl: "https://openlibrary.org/works/OL9W",
    });
  });

  it("serves repeated identical queries from the cache", async () => {
    fake.search.mockResolvedValue(makeSearchResult([HARRY_POTTER_DOC]));

    await request(context.app).get(SEARCH_URL).query({ q: "harry" });
    await request(context.app).get(SEARCH_URL).query({ q: "harry" });

    expect(fake.search).toHaveBeenCalledTimes(1);
  });

  it("refreshes cached search results after the TTL expires", async () => {
    const localFake = createFakeOpenLibraryClient();
    localFake.search.mockResolvedValue(makeSearchResult([HARRY_POTTER_DOC]));

    let now = 1_000;
    const local = await createCatalogTestContext(localFake.client, {
      cacheTtlMs: 1_000,
      now: () => now,
    });

    try {
      await request(local.app).get(SEARCH_URL).query({ q: "harry" });
      await request(local.app).get(SEARCH_URL).query({ q: "harry" });
      expect(localFake.search).toHaveBeenCalledTimes(1);

      now += 1_001;

      await request(local.app).get(SEARCH_URL).query({ q: "harry" });
      expect(localFake.search).toHaveBeenCalledTimes(2);
    } finally {
      await closeCatalogTestContext(local);
    }
  });

  it("deduplicates concurrent identical searches", async () => {
    let resolveSearch!: (value: ReturnType<typeof makeSearchResult>) => void;
    let markSearchStarted!: () => void;
    const searchStarted = new Promise<void>((resolve) => {
      markSearchStarted = resolve;
    });

    fake.search.mockImplementation(() => {
      markSearchStarted();
      return new Promise((resolve) => {
        resolveSearch = resolve;
      });
    });

    const first = request(context.app)
      .get(SEARCH_URL)
      .query({ q: "harry" });
    const second = request(context.app)
      .get(SEARCH_URL)
      .query({ q: "harry" });

    const pending = Promise.all([first, second]);

    await searchStarted;
    resolveSearch(makeSearchResult([HARRY_POTTER_DOC]));

    const [firstResponse, secondResponse] = await pending;

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);
    expect(fake.search).toHaveBeenCalledTimes(1);
  });

  it("maps external provider failures to meaningful statuses", async () => {
    const failures = [
      {
        error: new ApiError(504, "CATALOG_TIMEOUT", "Open Library timed out."),
        status: 504,
        code: "CATALOG_TIMEOUT",
      },
      {
        error: new ApiError(
          503,
          "CATALOG_RATE_LIMITED",
          "Open Library is rate-limiting requests.",
        ),
        status: 503,
        code: "CATALOG_RATE_LIMITED",
      },
      {
        error: new ApiError(
          502,
          "CATALOG_UNAVAILABLE",
          "Open Library is unavailable.",
        ),
        status: 502,
        code: "CATALOG_UNAVAILABLE",
      },
      {
        error: new ApiError(
          502,
          "CATALOG_INVALID_RESPONSE",
          "Open Library returned invalid data.",
        ),
        status: 502,
        code: "CATALOG_INVALID_RESPONSE",
      },
    ];

    for (const failure of failures) {
      fake.search.mockRejectedValueOnce(failure.error);

      const response = await request(context.app)
        .get(SEARCH_URL)
        .query({ q: "harry" });

      expect(response.status).toBe(failure.status);
      expect(response.body.error.code).toBe(failure.code);
    }
  });

  it("never adds discovered books to the reading challenge", async () => {
    fake.search.mockResolvedValue(makeSearchResult([HARRY_POTTER_DOC]));

    await request(context.app).get(SEARCH_URL).query({ q: "harry" });

    const response = await request(context.app).get("/api/books");
    const parsed = booksResponseSchema.parse(response.body);

    expect(parsed.data).toHaveLength(6);
  });
});
