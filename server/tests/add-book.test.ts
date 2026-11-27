import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  addBookResponseSchema,
  bookAlreadyExistsErrorSchema,
  bookResponseSchema,
  booksResponseSchema,
} from "@foxglove/shared";

import type { OpenLibraryWork } from "../src/schemas/open-library.schemas.js";
import { ApiError } from "../src/utils/api-error.js";
import {
  closeCatalogTestContext,
  createCatalogTestContext,
  type CatalogTestContext,
} from "./helpers/catalog-test-context.js";
import { createFakeOpenLibraryClient } from "./helpers/fake-open-library-client.js";

const BASE_WORK: OpenLibraryWork = {
  key: "/works/OL700W",
  title: "The Left Hand of Darkness",
  description: {
    value: "A landmark work of science fiction.",
  },
  subjects: ["Science fiction"],
  covers: [777],
  first_publish_date: "1969-03-01",
  authors: [{ author: { key: "/authors/OL1A" } }],
};

const ADD_BODY = {
  workKey: "/works/OL700W",
  category: "Fiction",
  totalPages: 223,
};

let fake: ReturnType<typeof createFakeOpenLibraryClient>;
let context: CatalogTestContext;

function editionFor(pages: number, work = BASE_WORK) {
  return {
    key: "/books/OL700M",
    title: work.title ?? "A Catalogue Edition",
    number_of_pages: pages,
    publishers: ["Test Publisher"],
    publish_date: "1969-03-01",
    isbn_10: ["0441478123"],
    isbn_13: ["9780441478125"],
    languages: [{ key: "/languages/eng" }],
    works: [{ key: work.key ?? BASE_WORK.key! }],
  };
}

beforeEach(async () => {
  fake = createFakeOpenLibraryClient();
  fake.getEditions.mockResolvedValue([editionFor(223)]);
  context = await createCatalogTestContext(fake.client);
});

afterEach(async () => {
  await closeCatalogTestContext(context);
});

function mockWork({
  work = BASE_WORK,
  author = "Ursula K. Le Guin",
}: {
  work?: OpenLibraryWork;
  author?: string;
} = {}) {
  fake.getWork.mockResolvedValue(work);
  fake.getAuthor.mockResolvedValue(author);
}

function postBook(body: Record<string, unknown>) {
  return request(context.app).post("/api/books").send(body);
}

async function addValidBook() {
  mockWork();
  const response = await postBook(ADD_BODY);
  expect(response.status).toBe(201);
  return addBookResponseSchema.parse(response.body).data;
}

describe("POST /api/books", () => {
  it("adds a verified catalogue book in the initial unread state", async () => {
    mockWork();
    const response = await postBook({
      ...ADD_BODY,
      totalPages: 999,
    });
    expect(response.status).toBe(201);
    const book = addBookResponseSchema.parse(response.body).data;

    expect(book).toMatchObject({
      title: "The Left Hand of Darkness",
      author: "Ursula K. Le Guin",
      category: "fiction",
      cover: "https://covers.openlibrary.org/b/id/777-M.jpg",
      coverTint: "#e8e2d6",
      blurb: "A landmark work of science fiction.",
      catalogWorkKey: "/works/OL700W",
      publishedYear: 1969,
      publishedDate: "1969-03-01",
      publisher: "Test Publisher",
      isbn10: "0441478123",
      isbn13: "9780441478125",
      editionKey: "/books/OL700M",
      language: "English",
      subjects: ["Science fiction"],
      totalPages: 223,
      currentPage: 0,
      isRead: false,
      finishedOn: null,
    });
    expect(book.id).toMatch(/^lib-[a-z0-9-]+$/);
    expect(fake.getWork).toHaveBeenCalledWith("OL700W");
    expect(fake.getAuthor).toHaveBeenCalledWith("OL1A");

    const allResponse = await request(context.app).get("/api/books");
    const all = booksResponseSchema.parse(allResponse.body).data;

    expect(all).toHaveLength(7);
    expect(all.some((entry) => entry.id === book.id)).toBe(true);
  });

  it("rejects invalid and missing work keys", async () => {
    for (const body of [
      { ...ADD_BODY, workKey: "not-a-work" },
      { ...ADD_BODY, workKey: "/authors/OL1A" },
      { category: "Fiction", totalPages: 223 },
    ]) {
      const response = await postBook(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }

    expect(fake.getWork).not.toHaveBeenCalled();
  });

  it("rejects invalid or missing categories", async () => {
    for (const body of [
      { ...ADD_BODY, category: "fiction" },
      { ...ADD_BODY, category: "Other" },
      { workKey: "/works/OL700W", totalPages: 223 },
    ]) {
      const response = await postBook(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }

    expect(fake.getWork).not.toHaveBeenCalled();
  });

  it("rejects negative, fractional, zero, and string page counts", async () => {
    for (const body of [
      { ...ADD_BODY, totalPages: -1 },
      { ...ADD_BODY, totalPages: 0 },
      { ...ADD_BODY, totalPages: 223.5 },
      { ...ADD_BODY, totalPages: "223" },
    ]) {
      const response = await postBook(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }

    expect(fake.getWork).not.toHaveBeenCalled();
  });

  it("rejects untrusted metadata supplied by the client", async () => {
    const response = await postBook({
      ...ADD_BODY,
      title: "Trusted Metadata?",
      author: "Not from Open Library",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(fake.getWork).not.toHaveBeenCalled();
  });

  it("rejects a duplicate catalogue work and preserves its progress", async () => {
    const first = await addValidBook();

    await request(context.app)
      .put(`/api/books/${first.id}/progress`)
      .send({ page: 50 });

    const duplicate = await postBook(ADD_BODY);

    expect(duplicate.status).toBe(409);
    expect(bookAlreadyExistsErrorSchema.safeParse(duplicate.body).success).toBe(
      true,
    );
    expect(fake.getWork).toHaveBeenCalledTimes(1);

    const existing = await request(context.app).get(
      `/api/books/${first.id}`,
    );
    const existingBook = bookResponseSchema.parse(existing.body).data;

    expect(existingBook.currentPage).toBe(50);
    expect(existingBook.isRead).toBe(false);

    const all = await request(context.app).get("/api/books");
    expect(booksResponseSchema.parse(all.body).data).toHaveLength(7);
  });

  it("handles concurrent duplicate requests without creating two books", async () => {
    mockWork();

    const [first, second] = await Promise.all([
      postBook(ADD_BODY),
      postBook(ADD_BODY),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const duplicate = [first, second].find(
      (response) => response.status === 409,
    );
    expect(
      duplicate &&
        bookAlreadyExistsErrorSchema.safeParse(duplicate.body).success,
    ).toBe(true);

    const all = await request(context.app).get("/api/books");
    const books = booksResponseSchema.parse(all.body).data;

    expect(books).toHaveLength(7);
    expect(
      books.filter((book) => book.title === BASE_WORK.title),
    ).toHaveLength(1);
  });

  it("rejects an exact normalized title-and-author match with an original book", async () => {
    await request(context.app)
      .put("/api/books/the-hobbit/progress")
      .send({ page: 40 });

    mockWork({
      work: {
        key: "/works/OL703W",
        title: "The Hobbit",
        authors: [{ author: { key: "/authors/OL900A" } }],
      },
      author: "J. R. R. Tolkien",
    });
    fake.getEditions.mockResolvedValue([
      editionFor(310, {
        key: "/works/OL703W",
        title: "The Hobbit",
        authors: [{ author: { key: "/authors/OL900A" } }],
      }),
    ]);

    const response = await postBook({
      workKey: "/works/OL703W",
      category: "Fiction",
      totalPages: 310,
    });

    expect(response.status).toBe(409);

    const hobbit = await request(context.app).get(
      "/api/books/the-hobbit",
    );
    const book = bookResponseSchema.parse(hobbit.body).data;

    expect(book.currentPage).toBe(40);
    expect(book.isRead).toBe(false);

    const all = await request(context.app).get("/api/books");
    expect(booksResponseSchema.parse(all.body).data).toHaveLength(6);
  });

  it("appends new books to the end of their selected category shelf", async () => {
    const fictionWork: OpenLibraryWork = {
      ...BASE_WORK,
      key: "/works/OL701W",
      title: "A New Fiction",
      authors: [{ author: { key: "/authors/OL801A" } }],
    };
    const nonfictionWork: OpenLibraryWork = {
      ...BASE_WORK,
      key: "/works/OL702W",
      title: "A New Nonfiction",
      authors: [{ author: { key: "/authors/OL802A" } }],
    };

    fake.getWork.mockImplementation(async (workId) =>
      workId === "OL701W" ? fictionWork : nonfictionWork,
    );
    fake.getEditions.mockImplementation(async (workId) => [
      {
        ...editionFor(
          workId === "OL701W" ? 223 : 180,
          workId === "OL701W" ? fictionWork : nonfictionWork,
        ),
        key: workId === "OL701W" ? "/books/OL701M" : "/books/OL702M",
        isbn_10: [workId === "OL701W" ? "1111111111" : "2222222222"],
        isbn_13: [
          workId === "OL701W" ? "9781111111111" : "9782222222222",
        ],
      },
    ]);
    fake.getAuthor.mockResolvedValue("Shelf Author");

    const fiction = await postBook({
      workKey: "/works/OL701W",
      category: "Fiction",
      totalPages: 223,
    });
    const nonfiction = await postBook({
      workKey: "/works/OL702W",
      category: "Nonfiction",
      totalPages: 180,
    });

    expect(fiction.status).toBe(201);
    expect(nonfiction.status).toBe(201);

    const all = await request(context.app).get("/api/books");
    const books = booksResponseSchema.parse(all.body).data;

    expect(books.map((book) => book.title)).toEqual([
      "The Hobbit",
      "Matilda",
      "The Secret Garden",
      "A New Fiction",
      "The Story of My Life",
      "A Brief History of Time",
      "The Diary of a Young Girl",
      "A New Nonfiction",
    ]);

    const fictionBooks = books.filter(
      (book) => book.category === "fiction",
    );
    const nonfictionBooks = books.filter(
      (book) => book.category === "nonfiction",
    );

    expect(fictionBooks.map((book) => book.title)).toEqual([
      "The Hobbit",
      "Matilda",
      "The Secret Garden",
      "A New Fiction",
    ]);
    expect(nonfictionBooks.map((book) => book.title)).toEqual([
      "The Story of My Life",
      "A Brief History of Time",
      "The Diary of a Young Girl",
      "A New Nonfiction",
    ]);
  });

  it("supports page progress and read/unread updates on added books", async () => {
    const book = await addValidBook();

    const partial = await request(context.app)
      .put(`/api/books/${book.id}/progress`)
      .send({ page: 50 });

    expect(partial.status).toBe(200);
    let updated = bookResponseSchema.parse(partial.body).data;
    expect(updated.currentPage).toBe(50);
    expect(updated.isRead).toBe(false);
    expect(updated.finishedOn).toBeNull();

    const read = await request(context.app)
      .put(`/api/books/${book.id}`)
      .send({ isRead: true });

    expect(read.status).toBe(200);
    updated = bookResponseSchema.parse(read.body).data;
    expect(updated.currentPage).toBe(223);
    expect(updated.isRead).toBe(true);
    expect(updated.finishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const unread = await request(context.app)
      .put(`/api/books/${book.id}`)
      .send({ isRead: false });

    expect(unread.status).toBe(200);
    updated = bookResponseSchema.parse(unread.body).data;
    expect(updated.currentPage).toBe(0);
    expect(updated.isRead).toBe(false);
    expect(updated.finishedOn).toBeNull();
  });

  it("includes added books in overall and category progress calculations", async () => {
    const book = await addValidBook();

    await request(context.app)
      .put(`/api/books/${book.id}`)
      .send({ isRead: true });

    const all = await request(context.app).get("/api/books");
    const books = booksResponseSchema.parse(all.body).data;

    const totalPages = books.reduce(
      (total, entry) => total + entry.totalPages,
      0,
    );
    const fiction = books.filter(
      (entry) => entry.category === "fiction",
    );
    const nonfiction = books.filter(
      (entry) => entry.category === "nonfiction",
    );

    expect(books).toHaveLength(7);
    expect(totalPages).toBe(2_051);
    expect(fiction).toHaveLength(4);
    expect(nonfiction).toHaveLength(3);
    expect(
      books.filter((entry) => entry.isRead),
    ).toHaveLength(1);
  });

  it("rejects a duplicate edition even when the work key differs", async () => {
    await addValidBook();

    const otherWork: OpenLibraryWork = {
      ...BASE_WORK,
      key: "/works/OL799W",
      title: "The Left Hand of Darkness (Anniversary Edition)",
    };
    mockWork({ work: otherWork });
    fake.getEditions.mockResolvedValue([
      {
        ...editionFor(223, otherWork),
        key: "/books/OL799M",
        works: [{ key: "/works/OL799W" }],
        isbn_10: ["0441478123"],
        isbn_13: ["9780441478125"],
      },
    ]);

    const response = await postBook({
      workKey: "/works/OL799W",
      category: "Fiction",
      isbn: "9780441478125",
    });

    expect(response.status).toBe(409);
    expect(bookAlreadyExistsErrorSchema.safeParse(response.body).success).toBe(
      true,
    );
    expect(await context.db.books.countDocuments()).toBe(7);
  });

  it("uses the exact edition selected in the details view", async () => {
    mockWork();
    fake.getEditions.mockResolvedValue([
      {
        ...editionFor(310),
        key: "/books/OL700M",
        isbn_10: ["1111111111"],
        isbn_13: ["9781111111111"],
      },
      {
        ...editionFor(223),
        key: "/books/OL701M",
        isbn_10: ["0441478123"],
        isbn_13: ["9780441478125"],
      },
    ]);

    const response = await postBook({
      ...ADD_BODY,
      isbn: "9781111111111",
      editionKey: "/books/OL701M",
    });

    expect(response.status).toBe(201);
    const book = addBookResponseSchema.parse(response.body).data;
    expect(book.totalPages).toBe(223);
    expect(book.editionKey).toBe("/books/OL701M");
    expect(book.isbn13).toBe("9780441478125");
  });

  it("stores an edition without a reliable page count as unavailable", async () => {
    mockWork();
    fake.getEditions.mockResolvedValue([]);

    const response = await postBook(ADD_BODY);

    expect(response.status).toBe(201);
    const book = addBookResponseSchema.parse(response.body).data;
    expect(book.totalPages).toBeNull();
    expect(book.currentPage).toBe(0);
    expect(book.isRead).toBe(false);
    expect(await context.db.books.countDocuments()).toBe(7);

    const progress = await request(context.app)
      .put(`/api/books/${book.id}/progress`)
      .send({ page: 10 });
    expect(progress.status).toBe(422);
    expect(progress.body.error.code).toBe("PAGE_COUNT_UNAVAILABLE");

    const finished = await request(context.app)
      .put(`/api/books/${book.id}`)
      .send({ isRead: true });
    expect(finished.status).toBe(422);
    expect(finished.body.error.code).toBe("PAGE_COUNT_UNAVAILABLE");
  });

  it("prefers the edition matching the supplied ISBN hint", async () => {
    mockWork();
    fake.getEditions.mockResolvedValue([
      {
        ...editionFor(310),
        key: "/books/OL700M",
        isbn_10: ["1111111111"],
        isbn_13: ["9781111111111"],
      },
      {
        ...editionFor(223),
        key: "/books/OL701M",
        isbn_10: ["0441478123"],
        isbn_13: ["9780441478125"],
      },
    ]);

    const response = await postBook({
      ...ADD_BODY,
      isbn: "9780441478125",
    });

    expect(response.status).toBe(201);
    const book = addBookResponseSchema.parse(response.body).data;
    expect(book.totalPages).toBe(223);
    expect(book.editionKey).toBe("/books/OL701M");
    expect(book.isbn13).toBe("9780441478125");
  });

  it("handles unavailable catalogue metadata without inserting a book", async () => {
    fake.getWork.mockRejectedValue(
      new ApiError(
        502,
        "CATALOG_UNAVAILABLE",
        "The Open Library catalogue is temporarily unavailable.",
      ),
    );

    const response = await postBook(ADD_BODY);

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe("CATALOG_UNAVAILABLE");

    const all = await request(context.app).get("/api/books");
    expect(booksResponseSchema.parse(all.body).data).toHaveLength(6);
  });

  it("uses graceful fallbacks for missing optional metadata", async () => {
    mockWork({
      work: {
        key: "/works/OL704W",
        title: "A Minimal Catalogue Work",
      },
    });
    fake.getEditions.mockResolvedValue([
      editionFor(111, {
        key: "/works/OL704W",
        title: "A Minimal Catalogue Work",
      }),
    ]);

    const response = await postBook({
      workKey: "/works/OL704W",
      category: "Nonfiction",
      totalPages: 111,
    });

    expect(response.status).toBe(201);

    const book = addBookResponseSchema.parse(response.body).data;
    expect(book).toMatchObject({
      title: "A Minimal Catalogue Work",
      author: "Unknown author",
      cover: "/covers/placeholder.svg",
      coverTint: "#e8e2d6",
      blurb: "No description is available for this work.",
      catalogWorkKey: "/works/OL704W",
      publishedYear: 1969,
      totalPages: 111,
      currentPage: 0,
      isRead: false,
      finishedOn: null,
    });
    expect(fake.getAuthor).not.toHaveBeenCalled();
  });

  it("persists added books and their progress across a database reopen", async () => {
    const databaseName = `foxglove_add_book_${Date.now()}`;

    let first: CatalogTestContext | null = null;
    let second: CatalogTestContext | null = null;

    try {
      const firstFake = createFakeOpenLibraryClient();
      first = await createCatalogTestContext(firstFake.client, {
        databaseName,
      });
      firstFake.getWork.mockResolvedValue(BASE_WORK);
      firstFake.getEditions.mockResolvedValue([editionFor(223)]);
      firstFake.getAuthor.mockResolvedValue("Ursula K. Le Guin");

      const addResponse = await request(first.app)
        .post("/api/books")
        .send(ADD_BODY);

      expect(addResponse.status).toBe(201);
      const added = addBookResponseSchema.parse(addResponse.body).data;

      await request(first.app)
        .put(`/api/books/${added.id}/progress`)
        .send({ page: 30 });

      await first.db.close();
      first = null;

      const secondFake = createFakeOpenLibraryClient();
      second = await createCatalogTestContext(secondFake.client, {
        databaseName,
      });

      const all = await request(second.app).get("/api/books");
      const books = booksResponseSchema.parse(all.body).data;

      expect(books).toHaveLength(7);

      const persisted = books.find(
        (book) => book.catalogWorkKey === "/works/OL700W",
      );
      expect(persisted).toMatchObject({
        id: added.id,
        currentPage: 30,
        isRead: false,
        finishedOn: null,
      });
      expect(
        books.filter((book) => book.title === BASE_WORK.title),
      ).toHaveLength(1);
    } finally {
      if (first) await first.db.close();
      if (second) await closeCatalogTestContext(second);
    }
  });

  it("enforces the catalogue work-key database constraint", async () => {
    const book = await addValidBook();

    await expect(
      context.db.books.updateOne(
        { _id: "matilda" },
        { $set: { catalogWorkKey: book.catalogWorkKey } },
      ),
    ).rejects.toMatchObject({ code: 11000 });
  });
});
