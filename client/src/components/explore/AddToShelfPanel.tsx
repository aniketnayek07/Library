import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  addBookCategorySchema,
  addBookRequestSchema,
  type AddBookCategory,
  type Book as ApiBook,
  type CatalogBook,
} from "@foxglove/shared";
import { CheckCircle2, Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useReadingLog } from "@/context/reading-log-context";
import {
  ApiRequestError,
  addBookToShelf,
  getApiErrorMessage,
} from "@/lib/api";
import { cn } from "@/lib/utils";

interface AddToShelfPanelProps {
  book: CatalogBook;
}

type PanelMode = "idle" | "form" | "success" | "duplicate";

interface FieldErrors {
  category?: string;
  totalPages?: string;
  form?: string;
}

const CATEGORY_OPTIONS = addBookCategorySchema.options;

function fieldLabel(category: AddBookCategory) {
  return category === "Fiction" ? "Fiction" : "Nonfiction";
}

function friendlyTotalPagesMessage(message: string) {
  if (message.includes("integer")) return "Use a whole page count.";
  if (message.includes("positive")) return "Page count must be at least 1.";
  if (message.includes("number")) return "Enter a page count.";
  return message;
}

function extractValidationErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  const errors: FieldErrors = {};

  for (const issue of issues) {
    if (issue.path[0] === "category") {
      errors.category = issue.message;
    } else if (issue.path[0] === "totalPages") {
      errors.totalPages = friendlyTotalPagesMessage(issue.message);
    } else {
      errors.form = issue.message;
    }
  }

  return errors;
}

function extractApiFieldErrors(error: ApiRequestError): FieldErrors {
  const errors: FieldErrors = {};

  for (const detail of error.details ?? []) {
    if (detail.path === "category") {
      errors.category = detail.message;
    } else if (detail.path === "totalPages") {
      errors.totalPages = friendlyTotalPagesMessage(detail.message);
    } else {
      errors.form = detail.message;
    }
  }

  if (!errors.category && !errors.totalPages && !errors.form) {
    errors.form = error.message;
  }

  return errors;
}

export function AddToShelfPanel({ book }: AddToShelfPanelProps) {
  const { refreshBooks, markRecentlyAdded } = useReadingLog();
  const [mode, setMode] = useState<PanelMode>("idle");
  const [category, setCategory] = useState<AddBookCategory | "">("");
  const [totalPages, setTotalPages] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [refreshWarning, setRefreshWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [addedBook, setAddedBook] = useState<ApiBook | null>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mode === "form") categoryRef.current?.focus();
    if (mode === "success" || mode === "duplicate") resultRef.current?.focus();
  }, [mode]);

  const openForm = () => {
    setFieldErrors({});
    setSubmissionError(null);
    setRefreshWarning(null);
    setMode("form");
  };

  const cancelForm = () => {
    setFieldErrors({});
    setSubmissionError(null);
    setMode("idle");
  };

  const refreshAfterDuplicate = async () => {
    try {
      await refreshBooks();
    } catch {
      setRefreshWarning(
        "This book is already in your library, but the shelf view could not refresh. Reload My Shelf to see it.",
      );
    }
  };

  const reconcileUncertainOutcome = async (cause: unknown) => {
    const message = getApiErrorMessage(cause);

    try {
      const books = await refreshBooks();
      const existing = books.find(
        (entry) => entry.catalogWorkKey === book.workKey,
      );

      if (existing) {
        setAddedBook(existing);
        setMode("duplicate");
        return;
      }
    } catch {
      // Fall through to the explicit uncertain-outcome message.
    }

    setSubmissionError(
      `${message} We couldn't confirm whether the book was added. Check My Shelf before trying again.`,
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setSubmissionError(null);
    setRefreshWarning(null);

    if (!category) {
      setFieldErrors({ category: "Choose Fiction or Nonfiction." });
      return;
    }

    const wireRequest = {
      workKey: book.workKey,
      category,
      totalPages: totalPages.trim() === "" ? 0 : Number(totalPages),
    };
    const validation = addBookRequestSchema.safeParse(wireRequest);

    if (!validation.success) {
      setFieldErrors(extractValidationErrors(validation.error.issues));
      return;
    }

    setSubmitting(true);

    try {
      const added = await addBookToShelf(wireRequest);
      setAddedBook(added);

      try {
        const books = await refreshBooks();

        if (books.some((entry) => entry.id === added.id)) {
          markRecentlyAdded(added.id);
        }
      } catch {
        setRefreshWarning(
          "The book was added, but the shelf view could not refresh. Reload My Shelf to see it.",
        );
      }

      setMode("success");
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        if (cause.code === "BOOK_ALREADY_EXISTS") {
          await refreshAfterDuplicate();
          setMode("duplicate");
          return;
        }

        if (cause.code === "VALIDATION_ERROR") {
          setFieldErrors(extractApiFieldErrors(cause));
          return;
        }

        if (cause.code.startsWith("CATALOG_")) {
          setSubmissionError(cause.message);
          return;
        }
      }

      await reconcileUncertainOutcome(cause);
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === "success" || mode === "duplicate") {
    const isDuplicate = mode === "duplicate";
    const title = addedBook?.title ?? book.title;
    const shelfCategory =
      addedBook?.category === "fiction" || addedBook?.category === "nonfiction"
        ? addedBook.category === "fiction"
          ? "Fiction"
          : "Nonfiction"
        : category || "your";
    const shelfTargetCategory =
      addedBook?.category ??
      (category === "Fiction"
        ? "fiction"
        : category === "Nonfiction"
          ? "nonfiction"
          : null);
    const shelfHref = shelfTargetCategory
      ? `#${shelfTargetCategory}`
      : "#shelf";

    return (
      <div
        ref={resultRef}
        tabIndex={-1}
        role="status"
        className="mt-7 rounded-[20px] border border-success/20 bg-success/[0.06] p-5 outline-none"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
          <div>
            <p className="font-display text-xl leading-tight text-ink">
              {isDuplicate ? "Already in My Shelf" : "Added to My Shelf"}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              {isDuplicate
                ? `“${title}” is already in your library. The shelf has been refreshed.`
                : `“${title}” is now on your ${shelfCategory.toLowerCase()} shelf.`}
            </p>
            {refreshWarning ? (
              <p className="mt-3 text-xs leading-relaxed text-rust" role="alert">
                {refreshWarning}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <DialogClose asChild>
            <a
              href={shelfHref}
              className="inline-flex h-9 items-center justify-center rounded-full bg-forest px-4 text-[0.8125rem] font-medium text-cream transition-colors hover:bg-forest-soft"
            >
              View My Shelf
            </a>
          </DialogClose>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="sm">
              Close
            </Button>
          </DialogClose>
        </div>
      </div>
    );
  }

  if (mode === "idle") {
    return (
      <div className="mt-7 flex flex-col gap-4 rounded-[20px] border border-line bg-paper/55 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow text-gold-ink">Add to My Shelf</p>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            Keep this catalogue book in your personal reading library and track
            its progress alongside the season shelf.
          </p>
        </div>
        <Button type="button" onClick={openForm} className="shrink-0">
          <Plus className="size-4" />
          Add to My Shelf
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={submitting}
      className="mt-7 rounded-[20px] border border-line bg-paper/55 p-5"
    >
      <p className="eyebrow text-gold-ink">Add to My Shelf</p>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-soft">
        Choose a shelf and enter the edition&apos;s page count. The catalogue
        does not provide a reliable page count, and My Shelf uses it for reading
        progress.
      </p>

      <fieldset className="mt-5" disabled={submitting}>
        <legend className="text-[0.625rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
          Shelf category
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORY_OPTIONS.map((option, index) => {
            const isSelected = category === option;

            return (
              <label
                key={option}
                className={cn(
                  "cursor-pointer rounded-full border px-4 py-2 text-[0.625rem] font-semibold tracking-[0.13em] uppercase transition-all duration-200 focus-within:ring-2 focus-within:ring-gold/40",
                  isSelected
                    ? "border-forest bg-forest text-cream"
                    : "border-line bg-surface text-ink-soft hover:border-forest/30 hover:text-forest",
                )}
              >
                <input
                  ref={index === 0 ? categoryRef : undefined}
                  type="radio"
                  name={`shelf-category-${book.workKey}`}
                  value={option}
                  checked={isSelected}
                  onChange={() => {
                    setCategory(option);
                    setFieldErrors((current) => ({
                      ...current,
                      category: undefined,
                    }));
                  }}
                  disabled={submitting}
                  className="sr-only"
                />
                {fieldLabel(option)}
              </label>
            );
          })}
        </div>
        {fieldErrors.category ? (
          <p className="mt-2 text-xs font-medium text-rust" role="alert">
            {fieldErrors.category}
          </p>
        ) : null}
      </fieldset>

      <div className="mt-5">
        <Label htmlFor="add-book-total-pages" className="text-xs text-ink">
          Page count
        </Label>
        <Input
          id="add-book-total-pages"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={totalPages}
          onChange={(event) => {
            setTotalPages(event.target.value);
            setFieldErrors((current) => ({
              ...current,
              totalPages: undefined,
            }));
          }}
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.totalPages)}
          aria-describedby={
            fieldErrors.totalPages ? "add-book-pages-error" : undefined
          }
          className="mt-2 h-11 max-w-[180px]"
        />
        {fieldErrors.totalPages ? (
          <p
            id="add-book-pages-error"
            className="mt-2 text-xs font-medium text-rust"
            role="alert"
          >
            {fieldErrors.totalPages}
          </p>
        ) : null}
      </div>

      {fieldErrors.form ? (
        <p className="mt-4 rounded-[12px] border border-rust/20 bg-rust/[0.06] px-3 py-2 text-xs font-medium text-rust" role="alert">
          {fieldErrors.form}
        </p>
      ) : null}

      {submissionError ? (
        <p className="mt-4 rounded-[12px] border border-rust/20 bg-rust/[0.06] px-3 py-2 text-xs font-medium text-rust" role="alert">
          {submissionError}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Adding…
            </>
          ) : (
            "Confirm add"
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={cancelForm}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
