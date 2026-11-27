import type { Book, Category, ReadingLog } from "@/types/reading";

export interface CategoryReadCount {
  read: number;
  total: number;
}

export interface ShelfGroups {
  fiction: Book[];
  nonfiction: Book[];
  finished: Book[];
  counts: Record<Category, CategoryReadCount>;
}

export function isBookFinished(book: Book, log: ReadingLog) {
  const progress = log[book.id];
  if (!progress) return false;

  if (progress.finishedOn !== null) return true;

  return book.pages !== null && progress.page >= book.pages;
}

export function groupShelfBooks(
  books: readonly Book[],
  log: ReadingLog = {},
): ShelfGroups {
  const seen = new Set<string>();
  const fiction: Book[] = [];
  const nonfiction: Book[] = [];
  const finished: Book[] = [];
  const counts: Record<Category, CategoryReadCount> = {
    fiction: { read: 0, total: 0 },
    nonfiction: { read: 0, total: 0 },
  };

  for (const book of books) {
    if (seen.has(book.id)) continue;
    seen.add(book.id);

    counts[book.category].total += 1;

    if (isBookFinished(book, log)) {
      finished.push(book);
      counts[book.category].read += 1;
    } else if (book.category === "fiction") {
      fiction.push(book);
    } else if (book.category === "nonfiction") {
      nonfiction.push(book);
    }
  }

  return { fiction, nonfiction, finished, counts };
}
