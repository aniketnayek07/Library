import type {
  Book,
  BookStatus,
  ReadingLog,
  SeasonStats,
} from "@/types/reading";

export function clampPage(page: number, book: Book) {
  const rounded = Math.max(0, Math.round(page));
  return book.pages === null ? rounded : Math.min(book.pages, rounded);
}

export function getBookProgress(book: Book, page: number) {
  if (book.pages === null) {
    return {
      page: Math.max(0, Math.round(page)),
      percentage: null,
      pagesLeft: null,
    };
  }

  const safePage = Math.min(Math.max(page, 0), book.pages);
  const percentage = Math.round((safePage / book.pages) * 100);
  return {
    page: safePage,
    percentage,
    pagesLeft: Math.max(0, book.pages - safePage),
  };
}

export function getBookStatus(book: Book, page: number): BookStatus {
  if (book.pages === null) return page > 0 ? "reading" : "not-started";
  if (page >= book.pages) return "finished";
  if (page > 0) return "reading";
  return "not-started";
}

export function getStatusLabel(book: Book, page: number) {
  const status = getBookStatus(book, page);
  if (book.pages === null) {
    return status === "not-started" ? "Not started" : "Reading";
  }
  if (status === "finished") return "Finished";
  if (status === "not-started") return "Not started";
  return page / book.pages < 0.2 ? "Just started" : "Reading";
}

export function getSeasonStats(
  books: readonly Book[],
  log: ReadingLog,
): SeasonStats {
  let pagesRead = 0;
  let fictionRead = 0;
  let fictionTotal = 0;
  let nonfictionRead = 0;
  let nonfictionTotal = 0;
  let booksFinished = 0;
  let booksInProgress = 0;

  for (const book of books) {
    const page =
      book.pages === null
        ? Math.max(log[book.id]?.page ?? 0, 0)
        : Math.min(Math.max(log[book.id]?.page ?? 0, 0), book.pages);
    pagesRead += page;

    if (book.category === "fiction") {
      fictionRead += page;
      fictionTotal += book.pages ?? 0;
    } else {
      nonfictionRead += page;
      nonfictionTotal += book.pages ?? 0;
    }

    if (book.pages !== null && page >= book.pages) {
      booksFinished += 1;
    } else if (page > 0) {
      booksInProgress += 1;
    }
  }

  const totalPages = books.reduce(
    (total, book) => total + (book.pages ?? 0),
    0,
  );

  return {
    pagesRead,
    totalPages,
    pagesRemaining: Math.max(0, totalPages - pagesRead),
    overallPercent:
      totalPages > 0 ? Math.round((pagesRead / totalPages) * 100) : 0,
    booksTotal: books.length,
    booksFinished,
    booksInProgress,
    fiction: {
      read: fictionRead,
      total: fictionTotal,
      percent:
        fictionTotal > 0 ? Math.round((fictionRead / fictionTotal) * 100) : 0,
    },
    nonfiction: {
      read: nonfictionRead,
      total: nonfictionTotal,
      percent:
        nonfictionTotal > 0
          ? Math.round((nonfictionRead / nonfictionTotal) * 100)
          : 0,
    },
  };
}

export function formatFinishDate(isoDate: string | null) {
  if (!isoDate) return null;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
  }).format(new Date(`${isoDate}T12:00:00`));
}
