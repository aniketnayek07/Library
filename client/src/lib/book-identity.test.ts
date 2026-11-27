import { describe, expect, it } from "vitest";
import type { CatalogBook } from "@foxglove/shared";

import {
  filterCatalogBooksAgainstShelf,
  isCatalogBookOnShelf,
} from "@/lib/book-identity";
import type { Book } from "@/types/reading";

const CATALOG_BOOK: CatalogBook = {
  workKey: "/works/OL700W",
  title: "The Left Hand of Darkness",
  authors: ["Ursula K. Le Guin"],
  publicationYear: 1969,
  coverId: null,
  coverUrl: null,
  isbn: "9780441478125",
  subjects: ["Science fiction"],
  openLibraryUrl: "https://openlibrary.org/works/OL700W",
};

function shelfBook(overrides: Partial<Book> = {}): Book {
  return {
    id: "lib-1",
    title: CATALOG_BOOK.title,
    author: CATALOG_BOOK.authors[0]!,
    category: "fiction",
    pages: 223,
    published: "1969",
    cover: "/covers/placeholder.svg",
    coverTint: "#e8e2d6",
    blurb: "A landmark work of science fiction.",
    catalogWorkKey: null,
    isbn10: null,
    isbn13: null,
    editionKey: null,
    ...overrides,
  };
}

describe("book identity matching", () => {
  it("matches on ISBN-13 before anything else", () => {
    const shelf = shelfBook({
      isbn13: "9780441478125",
      catalogWorkKey: "/works/OL999W",
      title: "A Different Printing",
      author: "Another Writer",
    });

    expect(isCatalogBookOnShelf(CATALOG_BOOK, [shelf])).toBe(true);
  });

  it("matches on ISBN-10 when only that identifier is present", () => {
    const shelf = shelfBook({
      isbn10: "0441478123",
      catalogWorkKey: null,
      title: "A Different Printing",
      author: "Another Writer",
    });

    expect(isCatalogBookOnShelf(CATALOG_BOOK, [shelf])).toBe(true);
  });

  it("matches an edition key", () => {
    const shelf = shelfBook({
      catalogWorkKey: null,
      editionKey: "/books/OL123M",
      title: "A Different Printing",
      author: "Another Writer",
    });

    expect(
      isCatalogBookOnShelf(
        { ...CATALOG_BOOK, editionKey: "/books/OL123M" },
        [shelf],
      ),
    ).toBe(true);
  });

  it("falls back to normalized title and author", () => {
    const shelf = shelfBook({
      title: "the left hand of darkness",
      author: "Ursula K Le Guin",
    });

    expect(isCatalogBookOnShelf(CATALOG_BOOK, [shelf])).toBe(true);
  });

  it("does not treat a same-title book by another author as a duplicate", () => {
    const shelf = shelfBook({ author: "Another Writer" });

    expect(isCatalogBookOnShelf(CATALOG_BOOK, [shelf])).toBe(false);
  });

  it("filters shelf duplicates while preserving the remaining order", () => {
    const second: CatalogBook = {
      ...CATALOG_BOOK,
      workKey: "/works/OL701W",
      title: "The Dispossessed",
      isbn: null,
    };
    const shelf = shelfBook();

    expect(
      filterCatalogBooksAgainstShelf([CATALOG_BOOK, second], [shelf]),
    ).toEqual([second]);
  });
});
