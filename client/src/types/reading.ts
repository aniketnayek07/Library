export type Category = "fiction" | "nonfiction";

export type ShelfSection = Category | "finished";

export type BookStatus = "not-started" | "reading" | "finished";

export interface Book {
  id: string;
  title: string;
  author: string;
  category: Category;
  pages: number | null;
  published: string;
  cover: string;
  coverTint: string;
  blurb: string;
  catalogWorkKey?: string | null;
  isbn10?: string | null;
  isbn13?: string | null;
  editionKey?: string | null;
}

export interface BookProgress {
  page: number;
  finishedOn: string | null;
}

export type ReadingLog = Record<string, BookProgress>;

export interface CategoryProgress {
  read: number;
  total: number;
  percent: number;
}

export interface SeasonStats {
  pagesRead: number;
  totalPages: number;
  pagesRemaining: number;
  overallPercent: number;
  booksTotal: number;
  booksFinished: number;
  booksInProgress: number;
  fiction: CategoryProgress;
  nonfiction: CategoryProgress;
}
