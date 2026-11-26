import { createContext, useContext } from "react";

export interface ReadingLogDialogContextValue {
  openReadingLog: (bookId: string, trigger?: HTMLElement | null) => void;
}

export const ReadingLogDialogContext =
  createContext<ReadingLogDialogContextValue | null>(null);

export function useReadingLogDialog() {
  const context = useContext(ReadingLogDialogContext);
  if (!context) {
    throw new Error(
      "useReadingLogDialog must be used inside ReadingLogDialogProvider",
    );
  }
  return context;
}
