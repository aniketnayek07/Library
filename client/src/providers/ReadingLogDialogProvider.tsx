import { useCallback, useRef, useState, type ReactNode } from "react";

import { ReadingLogDialog } from "@/components/books/ReadingLogDialog";
import { ReadingLogDialogContext } from "@/context/reading-log-dialog-context";
import { useReadingLog } from "@/context/reading-log-context";

export function ReadingLogDialogProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { books } = useReadingLog();
  const [bookId, setBookId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);

  const openReadingLog = useCallback(
    (nextBookId: string, trigger?: HTMLElement | null) => {
      openerRef.current =
        trigger ?? (document.activeElement as HTMLElement | null);
      setBookId(nextBookId);
      setOpen(true);
    },
    [],
  );

  const activeBook = bookId
    ? (books.find((book) => book.id === bookId) ?? null)
    : null;

  return (
    <ReadingLogDialogContext.Provider value={{ openReadingLog }}>
      {children}
      <ReadingLogDialog
        book={activeBook}
        open={open}
        onOpenChange={setOpen}
        onAfterClose={() => openerRef.current?.focus()}
      />
    </ReadingLogDialogContext.Provider>
  );
}
