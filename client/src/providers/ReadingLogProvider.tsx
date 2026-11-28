import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Book as ApiBook } from "@foxglove/shared";

import {
  ReadingLogContext,
  type ReadingLogStatus,
  type SaveResult,
} from "@/context/reading-log-context";
import {
  getApiErrorMessage,
  getBooks,
  updateBookProgress,
  updateBookStatus,
} from "@/lib/api";
import { toReadingLog, toUiBook, toUiBooks } from "@/lib/book-adapter";
import { getSeasonStats } from "@/lib/reading-log";
import type { Book } from "@/types/reading";

const EMPTY_SAVING_IDS: ReadonlySet<string> = new Set();

export function ReadingLogProvider({ children }: { children: ReactNode }) {
  const [apiBooks, setApiBooks] = useState<ApiBook[]>([]);
  const [status, setStatus] = useState<ReadingLogStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [savingBookIds, setSavingBookIds] =
    useState<ReadonlySet<string>>(EMPTY_SAVING_IDS);
  const [recentlyAddedBookId, setRecentlyAddedBookId] = useState<string | null>(
    null,
  );
  const pendingSaves = useRef(new Set<string>());

  const loadBooks = useCallback(async () => {
    setStatus("loading");
    setError(null);

    try {
      const nextBooks = await getBooks();
      setApiBooks(nextBooks);
      setStatus("ready");
    } catch (cause) {
      setError(getApiErrorMessage(cause));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  const visibleApiBooks = useMemo(
    () => apiBooks.filter((book) => book.totalPages !== null),
    [apiBooks],
  );
  const books = useMemo(() => toUiBooks(visibleApiBooks), [visibleApiBooks]);
  const log = useMemo(() => toReadingLog(visibleApiBooks), [visibleApiBooks]);
  const stats = useMemo(() => getSeasonStats(books, log), [books, log]);

  const currentBook = useMemo<Book | null>(() => {
    const inProgress = visibleApiBooks.find(
      (book) =>
        book.totalPages !== null &&
        book.currentPage > 0 &&
        book.currentPage < book.totalPages,
    );
    const notStarted = visibleApiBooks.find((book) => book.currentPage === 0);
    const chosen =
      inProgress ?? notStarted ?? visibleApiBooks[visibleApiBooks.length - 1] ?? null;

    return chosen ? toUiBook(chosen) : null;
  }, [visibleApiBooks]);

  const beginSave = useCallback((bookId: string) => {
    pendingSaves.current.add(bookId);
    setSavingBookIds(new Set(pendingSaves.current));
  }, []);

  const endSave = useCallback((bookId: string) => {
    pendingSaves.current.delete(bookId);
    setSavingBookIds(new Set(pendingSaves.current));
  }, []);

  const updatePage = useCallback(
    async (bookId: string, page: number): Promise<SaveResult> => {
      const book = apiBooks.find((entry) => entry.id === bookId);
      if (!book) {
        return {
          ok: false,
          message: "That book is no longer on your shelf.",
        };
      }

      if (book.totalPages === null) {
        return {
          ok: false,
          message:
            "This book has no verified page count, so reading progress cannot be recorded for it.",
        };
      }

      if (
        !Number.isInteger(page) ||
        page < 0 ||
        page > book.totalPages
      ) {
        return {
          ok: false,
          message: `Choose a whole page between 0 and ${book.totalPages}.`,
        };
      }

      if (pendingSaves.current.has(bookId)) {
        return {
          ok: false,
          busy: true,
          message: "A save is already in progress for this book.",
        };
      }

      beginSave(bookId);

      try {
        const updated = await updateBookProgress(bookId, page);
        setApiBooks((previous) =>
          previous.map((entry) =>
            entry.id === updated.id ? updated : entry,
          ),
        );
        return { ok: true };
      } catch (cause) {
        return { ok: false, message: getApiErrorMessage(cause) };
      } finally {
        endSave(bookId);
      }
    },
    [apiBooks, beginSave, endSave],
  );

  const setReadStatus = useCallback(
    async (bookId: string, isRead: boolean): Promise<SaveResult> => {
      if (!apiBooks.some((entry) => entry.id === bookId)) {
        return {
          ok: false,
          message: "That book is no longer on your shelf.",
        };
      }

      if (pendingSaves.current.has(bookId)) {
        return {
          ok: false,
          busy: true,
          message: "A save is already in progress for this book.",
        };
      }

      beginSave(bookId);

      try {
        const updated = await updateBookStatus(bookId, isRead);
        setApiBooks((previous) =>
          previous.map((entry) =>
            entry.id === updated.id ? updated : entry,
          ),
        );
        return { ok: true };
      } catch (cause) {
        return { ok: false, message: getApiErrorMessage(cause) };
      } finally {
        endSave(bookId);
      }
    },
    [apiBooks, beginSave, endSave],
  );

  const refreshBooks = useCallback(async () => {
    const nextBooks = await getBooks();
    setApiBooks(nextBooks);
    setStatus("ready");
    setError(null);
    return nextBooks;
  }, []);

  const markRecentlyAdded = useCallback((bookId: string) => {
    setRecentlyAddedBookId(bookId);
  }, []);

  const acknowledgeRecentlyAdded = useCallback(() => {
    setRecentlyAddedBookId(null);
  }, []);

  const retry = useCallback(() => {
    void loadBooks();
  }, [loadBooks]);

  const value = useMemo(
    () => ({
      status,
      error,
      books,
      log,
      stats,
      currentBook,
      savingBookIds,
      updatePage,
      setReadStatus,
      refreshBooks,
      recentlyAddedBookId,
      markRecentlyAdded,
      acknowledgeRecentlyAdded,
      retry,
    }),
    [
      status,
      error,
      books,
      log,
      stats,
      currentBook,
      savingBookIds,
      updatePage,
      setReadStatus,
      refreshBooks,
      recentlyAddedBookId,
      markRecentlyAdded,
      acknowledgeRecentlyAdded,
      retry,
    ],
  );

  return (
    <ReadingLogContext.Provider value={value}>
      {children}
    </ReadingLogContext.Provider>
  );
}
