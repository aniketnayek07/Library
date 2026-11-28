import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book as ApiBook } from "@foxglove/shared";

import { useReadingLog } from "@/context/reading-log-context";
import {
  getBooks,
  updateBookProgress,
  updateBookStatus,
} from "@/lib/api";
import { ReadingLogProvider } from "@/providers/ReadingLogProvider";
import { makeApiBook, ORIGINAL_BOOKS } from "@/test/fixtures";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    getBooks: vi.fn(),
    updateBookProgress: vi.fn(),
    updateBookStatus: vi.fn(),
  };
});

const mockedGetBooks = vi.mocked(getBooks);
const mockedUpdateProgress = vi.mocked(updateBookProgress);
const mockedUpdateStatus = vi.mocked(updateBookStatus);

function Harness() {
  const {
    status,
    error,
    books,
    log,
    stats,
    updatePage,
    setReadStatus,
    refreshBooks,
    savingBookIds,
  } = useReadingLog();
  const [message, setMessage] = useState("");

  const run = async (action: () => Promise<{ ok: boolean; message?: string }>) => {
    const result = await action();
    setMessage(result.ok ? "ok" : (result.message ?? "failed"));
  };

  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="error">{error ?? ""}</span>
      <span data-testid="books">
        {books.map((book) => book.title).join("|")}
      </span>
      <span data-testid="stats">
        {stats.booksTotal}:{stats.pagesRead}:{stats.totalPages}:
        {stats.overallPercent}:{stats.booksFinished}:{stats.booksInProgress}:
        {stats.pagesRemaining}
      </span>
      <span data-testid="log">
        {Object.entries(log)
          .map(([id, progress]) => `${id}=${progress.page}`)
          .join("|")}
      </span>
      <span data-testid="saving">{[...savingBookIds].join(",")}</span>
      <span data-testid="message">{message}</span>

      <button
        type="button"
        onClick={() => void run(() => updatePage("the-hobbit", 30))}
      >
        save
      </button>
      <button
        type="button"
        onClick={() => void run(() => updatePage("the-hobbit", 999))}
      >
        save-invalid
      </button>
      <button
        type="button"
        onClick={() => void run(() => setReadStatus("the-hobbit", true))}
      >
        mark-read
      </button>
      <button type="button" onClick={() => void refreshBooks()}>
        refresh
      </button>
    </div>
  );
}

function renderDashboard() {
  return render(
    <ReadingLogProvider>
      <Harness />
    </ReadingLogProvider>,
  );
}

beforeEach(() => {
  mockedGetBooks.mockReset();
  mockedUpdateProgress.mockReset();
  mockedUpdateStatus.mockReset();

  mockedGetBooks.mockResolvedValue(ORIGINAL_BOOKS);
});

describe("ReadingLogProvider", () => {
  it("loads books from the API and derives dynamic statistics", async () => {
    renderDashboard();

    expect(screen.getByTestId("status")).toHaveTextContent("loading");

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    expect(mockedGetBooks).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("books")).toHaveTextContent(
      "The Hobbit|Matilda|The Secret Garden|The Story of My Life|A Brief History of Time|The Diary of a Young Girl",
    );
    expect(screen.getByTestId("stats")).toHaveTextContent(
      "6:1161:1828:64:2:4:667",
    );
    expect(screen.getByTestId("log")).toHaveTextContent("the-hobbit=223");
  });

  it("hides books without a verified page count from the shelf and statistics", async () => {
    mockedGetBooks.mockResolvedValue([
      ...ORIGINAL_BOOKS,
      makeApiBook({
        id: "no-page-count",
        title: "No Page Count",
        totalPages: null,
      }),
    ]);

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    expect(screen.getByTestId("books")).not.toHaveTextContent("No Page Count");
    expect(screen.getByTestId("log")).not.toHaveTextContent("no-page-count");
    expect(screen.getByTestId("stats")).toHaveTextContent(
      "6:1161:1828:64:2:4:667",
    );
  });

  it("shows a meaningful error state when the initial fetch fails", async () => {
    mockedGetBooks.mockRejectedValue(
      new Error("The library catalogue is unreachable."),
    );

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("error");
    });

    expect(screen.getByTestId("error")).toHaveTextContent(
      "The library catalogue is unreachable.",
    );
  });

  it("updates page progress only after the API confirms it", async () => {
    const user = userEvent.setup();
    mockedUpdateProgress.mockResolvedValue({
      ...ORIGINAL_BOOKS[0],
      currentPage: 30,
    });

    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    await user.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() => {
      expect(screen.getByTestId("log")).toHaveTextContent("the-hobbit=30");
    });
    expect(mockedUpdateProgress).toHaveBeenCalledWith("the-hobbit", 30);
    expect(screen.getByTestId("message")).toHaveTextContent("ok");
  });

  it("keeps the last saved value when an update fails", async () => {
    const user = userEvent.setup();
    mockedUpdateProgress.mockRejectedValue(
      new Error("The library refused that save."),
    );

    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    await user.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() => {
      expect(screen.getByTestId("message")).toHaveTextContent(
        "The library refused that save.",
      );
    });
    expect(screen.getByTestId("log")).toHaveTextContent("the-hobbit=223");
    expect(screen.getByTestId("saving")).toHaveTextContent("");
  });

  it("rejects pages outside the book range before calling the API", async () => {
    const user = userEvent.setup();

    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    await user.click(screen.getByRole("button", { name: "save-invalid" }));

    await waitFor(() => {
      expect(screen.getByTestId("message")).toHaveTextContent(
        "Choose a whole page between 0 and 310.",
      );
    });
    expect(mockedUpdateProgress).not.toHaveBeenCalled();
    expect(screen.getByTestId("log")).toHaveTextContent("the-hobbit=223");
  });

  it("prevents a second save while the first is pending", async () => {
    const user = userEvent.setup();
    let resolveSave!: (book: ApiBook) => void;

    mockedUpdateProgress.mockImplementation(
      () =>
        new Promise<ApiBook>((resolve) => {
          resolveSave = resolve;
        }),
    );

    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    await user.click(screen.getByRole("button", { name: "save" }));
    await user.click(screen.getByRole("button", { name: "save" }));

    expect(mockedUpdateProgress).toHaveBeenCalledTimes(1);

    resolveSave({ ...ORIGINAL_BOOKS[0], currentPage: 30 });

    await waitFor(() => {
      expect(screen.getByTestId("log")).toHaveTextContent("the-hobbit=30");
    });
  });

  it("applies a confirmed read status from the API", async () => {
    const user = userEvent.setup();
    mockedUpdateStatus.mockResolvedValue({
      ...ORIGINAL_BOOKS[0],
      currentPage: 310,
      isRead: true,
      finishedOn: "2026-11-24",
    });

    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    await user.click(screen.getByRole("button", { name: "mark-read" }));

    await waitFor(() => {
      expect(screen.getByTestId("log")).toHaveTextContent("the-hobbit=310");
    });
    expect(mockedUpdateStatus).toHaveBeenCalledWith("the-hobbit", true);
  });

  it("refreshes the shelf and statistics after an added book", async () => {
    const user = userEvent.setup();
    const addedBook = makeApiBook({
      id: "lib-added",
      title: "Added Book",
      totalPages: 100,
    });

    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });

    mockedGetBooks.mockResolvedValue([...ORIGINAL_BOOKS, addedBook]);
    await user.click(screen.getByRole("button", { name: "refresh" }));

    await waitFor(() => {
      expect(screen.getByTestId("books")).toHaveTextContent("Added Book");
    });
    expect(screen.getByTestId("stats")).toHaveTextContent(
      "7:1161:1928:60:2:4:767",
    );
    expect(mockedGetBooks).toHaveBeenCalledTimes(2);
  });

  it("recalculates dynamically when the backend shelf differs from six", async () => {
    mockedGetBooks.mockResolvedValue([
      makeApiBook({
        id: "one-book",
        title: "One Book",
        totalPages: 100,
        currentPage: 50,
      }),
    ]);

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready");
    });
    expect(screen.getByTestId("stats")).toHaveTextContent(
      "1:50:100:50:0:1:50",
    );
  });
});
