import { describe, expect, it } from "vitest";

import { toReadingLog, toUiBook, toUiBooks } from "@/lib/book-adapter";
import { makeApiBook, ORIGINAL_BOOKS } from "@/test/fixtures";

describe("book adapter", () => {
  it("maps the API book model to the existing UI view model", () => {
    const apiBook = makeApiBook({
      id: "the-hobbit",
      title: "The Hobbit",
      author: "J. R. R. Tolkien",
      totalPages: 310,
      currentPage: 223,
      publishedYear: 1937,
      cover: "/covers/the-hobbit.svg",
      coverTint: "#e3e9dc",
    });

    expect(toUiBook(apiBook)).toEqual({
      id: "the-hobbit",
      title: "The Hobbit",
      author: "J. R. R. Tolkien",
      category: "fiction",
      pages: 310,
      published: "1937",
      cover: "/covers/the-hobbit.svg",
      coverTint: "#e3e9dc",
      blurb: apiBook.blurb,
      catalogWorkKey: null,
      isbn10: null,
      isbn13: null,
      editionKey: null,
    });
  });

  it("uses safe display fallbacks for unknown publication years", () => {
    const apiBook = makeApiBook({
      id: "unknown-year",
      title: "Unknown Year",
      publishedYear: null,
    });

    expect(toUiBook(apiBook).published).toBe("Unknown");
  });

  it("adapts the complete shelf and its reading log", () => {
    const books = toUiBooks(ORIGINAL_BOOKS);
    const log = toReadingLog(ORIGINAL_BOOKS);

    expect(books).toHaveLength(6);
    expect(books.map((book) => book.title)).toEqual([
      "The Hobbit",
      "Matilda",
      "The Secret Garden",
      "The Story of My Life",
      "A Brief History of Time",
      "The Diary of a Young Girl",
    ]);
    expect(log["the-hobbit"]).toEqual({ page: 223, finishedOn: null });
    expect(log["matilda"]).toEqual({
      page: 240,
      finishedOn: "2026-10-02",
    });
  });
});
