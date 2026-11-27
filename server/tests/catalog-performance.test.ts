import { describe, expect, it } from "vitest";

import { createCatalogService } from "../src/services/catalog.service.js";
import { ApiError } from "../src/utils/api-error.js";
import { createFakeOpenLibraryClient } from "./helpers/fake-open-library-client.js";
import {
  HARRY_POTTER_DOC,
  WORK_DETAILS,
  makeSearchResult,
  makeWorkWithAuthors,
} from "./helpers/catalog-fixtures.js";

describe("catalog performance behaviour", () => {
  it("serves repeated searches from the cache and reports metrics", async () => {
    const fake = createFakeOpenLibraryClient();
    const search = makeSearchResult([HARRY_POTTER_DOC]);
    fake.search.mockResolvedValue(search);

    const service = createCatalogService({
      client: fake.client,
      searchCacheTtlMs: 1_000,
      staleTtlMs: 1_000,
    });
    const query = { q: "harry", page: 1, limit: 10 };

    await expect(service.search(query)).resolves.toMatchObject({
      totalResults: 1,
    });
    await expect(service.search(query)).resolves.toMatchObject({
      totalResults: 1,
    });

    expect(fake.search).toHaveBeenCalledTimes(1);
    expect(service.getCacheMetrics().search.hits).toBe(1);
    expect(service.getCacheMetrics().search.misses).toBe(1);
  });

  it("falls back to stale search data after a transient failure", async () => {
    const fake = createFakeOpenLibraryClient();
    fake.search.mockResolvedValue(makeSearchResult([HARRY_POTTER_DOC]));

    let now = 1_000;
    const service = createCatalogService({
      client: fake.client,
      searchCacheTtlMs: 100,
      staleTtlMs: 1_000,
      now: () => now,
    });
    const query = { q: "harry", page: 1, limit: 10 };

    await service.search(query);
    now += 150;
    fake.search.mockRejectedValue(
      new ApiError(502, "CATALOG_UNAVAILABLE", "Open Library is unavailable."),
    );

    await expect(service.search(query)).resolves.toMatchObject({
      totalResults: 1,
    });
    expect(fake.search).toHaveBeenCalledTimes(2);
    expect(service.getCacheMetrics().search.staleHits).toBe(1);
  });

  it("falls back to stale work details after a transient failure", async () => {
    const fake = createFakeOpenLibraryClient();
    fake.getWork.mockResolvedValue(WORK_DETAILS);
    fake.getAuthor.mockResolvedValue("J. K. Rowling");

    let now = 1_000;
    const service = createCatalogService({
      client: fake.client,
      workCacheTtlMs: 100,
      authorCacheTtlMs: 1_000,
      staleTtlMs: 1_000,
      now: () => now,
    });

    await service.getWork("OL1W");
    now += 150;
    fake.getWork.mockRejectedValue(
      new ApiError(504, "CATALOG_TIMEOUT", "Open Library timed out."),
    );

    await expect(service.getWork("OL1W")).resolves.toMatchObject({
      workKey: "/works/OL1W",
      title: WORK_DETAILS.title,
    });
    expect(service.getCacheMetrics().work.staleHits).toBe(1);
  });

  it("resolves authors in parallel and keeps partial results", async () => {
    const fake = createFakeOpenLibraryClient();
    fake.getWork.mockResolvedValue(makeWorkWithAuthors(3));

    let active = 0;
    let maxActive = 0;

    fake.getAuthor.mockImplementation(async (authorId) => {
      active += 1;
      maxActive = Math.max(maxActive, active);

      await new Promise((resolve) => setTimeout(resolve, 10));
      active -= 1;

      if (authorId === "OL2A") {
        throw new ApiError(
          504,
          "CATALOG_TIMEOUT",
          "Author lookup timed out.",
        );
      }

      return `Author ${authorId}`;
    });

    const service = createCatalogService({
      client: fake.client,
      authorCacheTtlMs: 1_000,
      staleTtlMs: 1_000,
    });

    const work = await service.getWork("OL1W");

    expect(maxActive).toBe(3);
    expect(work.authors).toEqual(["Author OL1A", "Author OL3A"]);
  });
});
