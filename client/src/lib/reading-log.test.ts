import { describe, expect, it } from "vitest";

import { toReadingLog, toUiBooks } from "@/lib/book-adapter";
import { getBookProgress, getSeasonStats } from "@/lib/reading-log";
import { makeApiBook } from "@/test/fixtures";

describe("reading statistics", () => {
  it("calculates every statistic from the supplied books", () => {
    const apiBooks = [
      makeApiBook({
        id: "fiction-one",
        title: "Fiction One",
        category: "fiction",
        totalPages: 100,
        currentPage: 50,
      }),
      makeApiBook({
        id: "fiction-two",
        title: "Fiction Two",
        category: "fiction",
        totalPages: 200,
        currentPage: 200,
        isRead: true,
        finishedOn: "2026-11-01",
      }),
      makeApiBook({
        id: "nonfiction-one",
        title: "Nonfiction One",
        category: "nonfiction",
        totalPages: 300,
        currentPage: 0,
      }),
    ];
    const books = toUiBooks(apiBooks);
    const stats = getSeasonStats(books, toReadingLog(apiBooks));

    expect(stats.booksTotal).toBe(3);
    expect(stats.booksFinished).toBe(1);
    expect(stats.booksInProgress).toBe(1);
    expect(stats.pagesRead).toBe(250);
    expect(stats.totalPages).toBe(600);
    expect(stats.pagesRemaining).toBe(350);
    expect(stats.overallPercent).toBe(42);
    expect(stats.fiction).toEqual({
      read: 250,
      total: 300,
      percent: 83,
    });
    expect(stats.nonfiction).toEqual({
      read: 0,
      total: 300,
      percent: 0,
    });
  });

  it("recalculates when the shelf changes without assuming six books", () => {
    const oneBook = [
      makeApiBook({
        id: "only-book",
        title: "Only Book",
        totalPages: 50,
        currentPage: 25,
      }),
    ];

    const stats = getSeasonStats(
      toUiBooks(oneBook),
      toReadingLog(oneBook),
    );

    expect(stats.booksTotal).toBe(1);
    expect(stats.overallPercent).toBe(50);
    expect(stats.pagesRemaining).toBe(25);
  });

  it("handles an empty shelf without dividing by zero", () => {
    const stats = getSeasonStats([], {});

    expect(stats).toMatchObject({
      booksTotal: 0,
      booksFinished: 0,
      booksInProgress: 0,
      pagesRead: 0,
      totalPages: 0,
      pagesRemaining: 0,
      overallPercent: 0,
      fiction: { read: 0, total: 0, percent: 0 },
      nonfiction: { read: 0, total: 0, percent: 0 },
    });
  });

  it("keeps page statistics honest when a page count is unavailable", () => {
    const apiBooks = [
      makeApiBook({
        id: "known",
        title: "Known Length",
        totalPages: 200,
        currentPage: 50,
      }),
      makeApiBook({
        id: "unknown",
        title: "Unknown Length",
        totalPages: null,
        currentPage: 25,
      }),
    ];
    const books = toUiBooks(apiBooks);
    const stats = getSeasonStats(books, toReadingLog(apiBooks));

    expect(stats.pagesRead).toBe(75);
    expect(stats.totalPages).toBe(200);
    expect(stats.pagesRemaining).toBe(125);
    expect(stats.booksFinished).toBe(0);
    expect(stats.booksInProgress).toBe(2);
    expect(getBookProgress(books[1], 25)).toEqual({
      page: 25,
      percentage: null,
      pagesLeft: null,
    });
  });

  it("clamps progress display to the book range", () => {
    const book = toUiBooks([
      makeApiBook({ id: "range", title: "Range", totalPages: 100 }),
    ])[0];

    expect(getBookProgress(book, -20)).toMatchObject({
      page: 0,
      percentage: 0,
      pagesLeft: 100,
    });
    expect(getBookProgress(book, 120)).toMatchObject({
      page: 100,
      percentage: 100,
      pagesLeft: 0,
    });
  });
});
