import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { catalogWorkResponseSchema } from "@foxglove/shared";

import { ApiError } from "../src/utils/api-error.js";
import {
  closeCatalogTestContext,
  createCatalogTestContext,
  type CatalogTestContext,
} from "./helpers/catalog-test-context.js";
import {
  BARE_WORK,
  HARRY_POTTER_DOC,
  SINGLE_AUTHOR_WORK,
  WORK_DETAILS,
  makeSearchResult,
  makeWorkWithAuthors,
} from "./helpers/catalog-fixtures.js";
import { createFakeOpenLibraryClient } from "./helpers/fake-open-library-client.js";

let fake: ReturnType<typeof createFakeOpenLibraryClient>;
let context: CatalogTestContext;

beforeEach(async () => {
  fake = createFakeOpenLibraryClient();
  context = await createCatalogTestContext(fake.client);
});

afterEach(async () => {
  await closeCatalogTestContext(context);
});

describe("GET /api/catalog/book/:key", () => {
  it("returns normalized individual work details", async () => {
    fake.getWork.mockResolvedValue(WORK_DETAILS);
    fake.getAuthor.mockImplementation(async (authorId) =>
      authorId === "OL1A" ? "J. K. Rowling" : "Mary GrandPré",
    );

    const response = await request(context.app).get(
      "/api/catalog/book/OL1W",
    );

    expect(response.status).toBe(200);

    const parsed = catalogWorkResponseSchema.parse(response.body);
    expect(parsed.data).toEqual({
      workKey: "/works/OL1W",
      title: "Harry Potter and the Philosopher's Stone",
      description:
        "A young wizard discovers his magical heritage and begins his first year at Hogwarts.",
      authors: ["J. K. Rowling", "Mary GrandPré"],
      publicationYear: 1997,
      coverId: 12345,
      coverUrl: "https://covers.openlibrary.org/b/id/12345-M.jpg",
      subjects: ["Fantasy", "Magic", "Wizards", "Schools"],
      openLibraryUrl: "https://openlibrary.org/works/OL1W",
    });

    expect(fake.getWork).toHaveBeenCalledWith("OL1W");
    expect(fake.getAuthor).toHaveBeenCalledTimes(2);
    expect(fake.getAuthor).toHaveBeenCalledWith("OL1A");
    expect(fake.getAuthor).toHaveBeenCalledWith("OL2A");
  });

  it("handles missing descriptions, authors, covers, and subjects", async () => {
    fake.getWork.mockResolvedValue(BARE_WORK);

    const response = await request(context.app).get(
      "/api/catalog/book/OL9W",
    );

    expect(response.status).toBe(200);

    const parsed = catalogWorkResponseSchema.parse(response.body);
    expect(parsed.data).toMatchObject({
      workKey: "/works/OL9W",
      title: "A Work With Only A Title",
      description: null,
      authors: [],
      publicationYear: null,
      coverId: null,
      coverUrl: null,
      subjects: [],
    });
    expect(fake.getAuthor).not.toHaveBeenCalled();
  });

  it("uses author names cached from a previous search", async () => {
    fake.search.mockResolvedValue(makeSearchResult([HARRY_POTTER_DOC]));
    fake.getWork.mockResolvedValue(SINGLE_AUTHOR_WORK);

    await request(context.app)
      .get("/api/catalog/search")
      .query({ q: "harry" });

    const response = await request(context.app).get(
      "/api/catalog/book/OL1W",
    );

    expect(response.status).toBe(200);

    const parsed = catalogWorkResponseSchema.parse(response.body);
    expect(parsed.data.authors).toEqual(["J. K. Rowling"]);
    expect(fake.getAuthor).not.toHaveBeenCalled();
  });

  it("limits author lookups to five per work request", async () => {
    fake.getWork.mockResolvedValue(makeWorkWithAuthors(7));
    fake.getAuthor.mockImplementation(
      async (authorId) => `Author ${authorId}`,
    );

    const response = await request(context.app).get(
      "/api/catalog/book/OL1W",
    );

    expect(response.status).toBe(200);

    const parsed = catalogWorkResponseSchema.parse(response.body);
    expect(fake.getAuthor).toHaveBeenCalledTimes(5);
    expect(parsed.data.authors).toHaveLength(5);
  });

  it("serves repeated work requests from the cache", async () => {
    fake.getWork.mockResolvedValue(WORK_DETAILS);
    fake.getAuthor.mockResolvedValue("An Author");

    await request(context.app).get("/api/catalog/book/OL1W");
    await request(context.app).get("/api/catalog/book/OL1W");

    expect(fake.getWork).toHaveBeenCalledTimes(1);
    expect(fake.getAuthor).toHaveBeenCalledTimes(2);
  });

  it("accepts an encoded full work key", async () => {
    fake.getWork.mockResolvedValue(SINGLE_AUTHOR_WORK);
    fake.getAuthor.mockResolvedValue("J. K. Rowling");

    const encodedKey = encodeURIComponent("/works/OL1W");
    const response = await request(context.app).get(
      `/api/catalog/book/${encodedKey}`,
    );

    expect(response.status).toBe(200);
    expect(fake.getWork).toHaveBeenCalledWith("OL1W");
  });

  it("returns 400 when the work key is missing", async () => {
    const response = await request(context.app).get("/api/catalog/book");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("WORK_KEY_REQUIRED");
    expect(fake.getWork).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid work key", async () => {
    const response = await request(context.app).get(
      "/api/catalog/book/not-a-work",
    );

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(fake.getWork).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown work", async () => {
    fake.getWork.mockRejectedValue(
      new ApiError(
        404,
        "CATALOG_WORK_NOT_FOUND",
        "That Open Library work could not be found.",
      ),
    );

    const response = await request(context.app).get(
      "/api/catalog/book/OL999W",
    );

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("CATALOG_WORK_NOT_FOUND");
  });

  it("maps work-provider failures without exposing internals", async () => {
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
      fake.getWork.mockRejectedValueOnce(failure.error);

      const response = await request(context.app).get(
        "/api/catalog/book/OL1W",
      );

      expect(response.status).toBe(failure.status);
      expect(response.body.error.code).toBe(failure.code);
      expect(JSON.stringify(response.body)).not.toContain("stack");
    }
  });

  it("returns partial work details when an author lookup fails", async () => {
    fake.getWork.mockResolvedValue(WORK_DETAILS);
    fake.getAuthor.mockRejectedValue(
      new ApiError(504, "CATALOG_TIMEOUT", "Author lookup timed out."),
    );

    const response = await request(context.app).get(
      "/api/catalog/book/OL1W",
    );

    expect(response.status).toBe(200);

    const parsed = catalogWorkResponseSchema.parse(response.body);
    expect(parsed.data.title).toBe(
      "Harry Potter and the Philosopher's Stone",
    );
    expect(parsed.data.authors).toEqual([]);
  });
});
