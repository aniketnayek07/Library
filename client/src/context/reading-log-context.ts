import { createContext, useContext } from "react";
import type { Book as ApiBook } from "@foxglove/shared";

import type { Book, ReadingLog, SeasonStats } from "@/types/reading";

export type ReadingLogStatus = "loading" | "ready" | "error";

export interface SaveResult {
  ok: boolean;
  message?: string;
  busy?: boolean;
}

export interface ReadingLogContextValue {
  status: ReadingLogStatus;
  error: string | null;
  books: Book[];
  log: ReadingLog;
  stats: SeasonStats;
  currentBook: Book | null;
  savingBookIds: ReadonlySet<string>;
  updatePage: (bookId: string, page: number) => Promise<SaveResult>;
  setReadStatus: (bookId: string, isRead: boolean) => Promise<SaveResult>;
  refreshBooks: () => Promise<ApiBook[]>;
  recentlyAddedBookId: string | null;
  markRecentlyAdded: (bookId: string) => void;
  acknowledgeRecentlyAdded: () => void;
  retry: () => void;
}

export const ReadingLogContext = createContext<ReadingLogContextValue | null>(
  null,
);

export function useReadingLog() {
  const context = useContext(ReadingLogContext);
  if (!context) {
    throw new Error("useReadingLog must be used inside ReadingLogProvider");
  }
  return context;
}
