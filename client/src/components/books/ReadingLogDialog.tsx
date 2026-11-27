import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Check, Loader2, Lock, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { useReadingLog } from "@/context/reading-log-context";
import {
  clampPage,
  formatFinishDate,
  getBookStatus,
  getStatusLabel,
} from "@/lib/reading-log";
import type { Book } from "@/types/reading";

interface ReadingLogDialogProps {
  book: Book | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAfterClose?: () => void;
}

interface ReadingLogFormProps {
  book: Book;
  onDone: () => void;
}

interface FormValues {
  page: number;
}

function ReadingLogProgressForm({ book, onDone }: ReadingLogFormProps) {
  const totalPages = book.pages ?? 0;
  const { log, updatePage, setReadStatus, savingBookIds } = useReadingLog();
  const stored = log[book.id];
  const currentPage = stored?.page ?? 0;
  const finishedDate = formatFinishDate(stored?.finishedOn ?? null);
  const saving = savingBookIds.has(book.id);
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        page: z
          .number({ error: "Enter a page number." })
          .int("Use a whole page number.")
          .min(0, "Pages begin at 0.")
          .max(totalPages, `This book has ${totalPages} pages.`),
      }),
    [totalPages],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: { page: currentPage },
  });

  const watchedPage = form.watch("page");
  const safePage = Number.isFinite(watchedPage)
    ? clampPage(watchedPage, book)
    : 0;
  const percentage = Math.round((safePage / totalPages) * 100);

  const handleSaveFailure = (message: string) => {
    const friendly =
      message || "Your last saved place is unchanged. Please try again.";
    setSaveError(friendly);
    form.setValue("page", currentPage, {
      shouldDirty: false,
      shouldValidate: true,
    });
    toast.error("Couldn't save your progress.", {
      description: friendly,
    });
  };

  const savePage = async (page: number) => {
    setSaveError(null);
    const result = await updatePage(book.id, page);

    if (!result.ok) {
      if (!result.busy) handleSaveFailure(result.message ?? "");
      return;
    }

    if (page >= totalPages) {
      toast.success(`“${book.title}” is finished.`, {
        description: "Another one for the season shelf.",
      });
    } else {
      toast.success(`Saved at page ${page}.`, {
        description: `${book.title} · ${Math.round((page / totalPages) * 100)}% complete`,
      });
    }

    onDone();
  };

  const onSubmit = (values: FormValues) => {
    void savePage(clampPage(values.page, book));
  };

  const handleFinish = () => {
    void savePage(totalPages);
  };

  const handleMarkUnread = async () => {
    setSaveError(null);
    const result = await setReadStatus(book.id, false);

    if (!result.ok) {
      if (!result.busy) handleSaveFailure(result.message ?? "");
      return;
    }

    toast.success(`“${book.title}” is unread again.`, {
      description: "Back at the beginning, ready when you are.",
    });
    onDone();
  };

  return (
    <form
      className="mt-7 space-y-6"
      onSubmit={form.handleSubmit(onSubmit)}
      aria-busy={saving}
      noValidate
    >
      <div className="rounded-[20px] border border-line bg-surface-soft/55 p-4 sm:p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-ink-soft">Your place</p>
            <p className="mt-2 font-display text-[2rem] leading-none tracking-[-0.03em] text-forest">
              {safePage}{" "}
              <span className="ml-1.5 font-sans text-xs font-medium tracking-normal text-ink-soft">
                of {totalPages} pages
              </span>
            </p>
          </div>
          <span className="font-display text-2xl text-gold-ink">
            {percentage}%
          </span>
        </div>

        <Controller
          control={form.control}
          name="page"
          render={({ field }) => (
            <Slider
              min={0}
              max={totalPages}
              step={1}
              value={[Number.isFinite(field.value) ? field.value : 0]}
              onValueChange={([value]) => field.onChange(value)}
              aria-label={`Reading progress for ${book.title}`}
              disabled={saving}
              className="mt-6 py-2"
            />
          )}
        />

        <div className="mt-2 flex items-center justify-between text-[0.625rem] font-medium tracking-[0.08em] text-ink-soft uppercase">
          <span>Page 0</span>
          <span>Page {totalPages}</span>
        </div>
      </div>

      {saveError ? (
        <p
          className="rounded-[14px] border border-rust/20 bg-rust/[0.06] px-4 py-3 text-xs font-medium text-rust"
          role="alert"
        >
          {saveError}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto"
          disabled={saving}
        >
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Save progress"
          )}
        </Button>

        {getBookStatus(book, currentPage) === "finished" ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-success/20 bg-success/[0.07] px-5 text-sm font-medium text-success">
              <Check className="size-4" />
              Finished{finishedDate ? ` ${finishedDate}` : ""}
            </span>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full sm:w-auto"
              disabled={saving}
              onClick={() => void handleMarkUnread()}
            >
              <RotateCcw className="size-4" />
              Mark as unread
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full sm:w-auto"
            disabled={saving}
            onClick={handleFinish}
          >
            <Check className="size-4" />
            Mark as finished
          </Button>
        )}
      </div>

      <p className="flex items-center gap-2 text-[11px] text-ink-soft">
        <Lock className="size-3.5" />
        Saved to the Foxglove Library catalogue.
      </p>
    </form>
  );
}

function UnavailableReadingProgress({ book }: { book: Book }) {
  return (
    <div
      role="status"
      className="mt-7 rounded-[20px] border border-gold/30 bg-gold/[0.06] p-5"
    >
      <p className="font-display text-xl leading-tight text-ink">
        Page count unavailable
      </p>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Open Library has not provided a verified page count for this edition, so
        Foxglove cannot record page progress without inventing a number.
        Progress tracking will become available when a reliable edition count is
        found.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-ink-soft">
        {book.title} remains on your shelf and can be opened again at any time.
      </p>
    </div>
  );
}

function ReadingLogForm({ book, onDone }: ReadingLogFormProps) {
  if (book.pages === null) {
    return <UnavailableReadingProgress book={book} />;
  }

  return <ReadingLogProgressForm book={book} onDone={onDone} />;
}

export function ReadingLogDialog({
  book,
  open,
  onOpenChange,
  onAfterClose,
}: ReadingLogDialogProps) {
  const { log } = useReadingLog();

  if (!book) return null;

  const stored = log[book.id];
  const page = stored?.page ?? 0;
  const statusLabel = getStatusLabel(book, page);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[calc(100%-1.5rem)] gap-0 p-0 sm:max-w-[920px]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onAfterClose?.();
        }}
      >
        <div className="grid md:grid-cols-[288px_minmax(0,1fr)]">
          <aside
            className="hidden flex-col justify-between p-6 md:flex"
            style={{ backgroundColor: book.coverTint }}
          >
            <div>
              <p className="eyebrow text-gold-ink">Reading log</p>
              <img
                src={book.cover}
                alt={`Cover of ${book.title} by ${book.author}`}
                className="mt-6 w-full rounded-[10px] shadow-[0_24px_44px_-20px_rgba(23,42,33,0.45)]"
              />
            </div>
            <div className="mt-6 text-xs leading-relaxed text-ink-soft">
              <p className="font-medium text-forest">
                {book.category === "fiction" ? "Fiction" : "Nonfiction"}
              </p>
              <p>
                {book.pages === null
                  ? "Page count unavailable"
                  : `${book.pages} pages`}{" "}
                ·{" "}
                {book.published === "Unknown"
                  ? "Publication year unknown"
                  : `First published ${book.published}`}
              </p>
            </div>
          </aside>

          <div className="relative max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-8 md:max-h-[min(760px,calc(100dvh-3rem))]">
            <DialogClose asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-4 right-4 z-10 rounded-full border border-line bg-surface/80 text-ink-soft hover:bg-surface hover:text-forest"
              >
                <X />
                <span className="sr-only">Close</span>
              </Button>
            </DialogClose>

            <div className="flex items-start gap-4 pr-10">
              <img
                src={book.cover}
                alt=""
                className="w-16 shrink-0 rounded-[5px] shadow-[0_12px_24px_-14px_rgba(23,42,33,0.5)] md:hidden"
              />
              <div>
                <p className="eyebrow text-gold-ink">
                  {book.category === "fiction" ? "Fiction" : "Nonfiction"} ·{" "}
                  {statusLabel}
                </p>
                <DialogTitle className="mt-2 text-[2rem] sm:text-[2.35rem]">
                  {book.title}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  {book.author}
                </DialogDescription>
              </div>
            </div>

            <p className="mt-4 max-w-xl text-sm leading-[1.7] text-ink-soft">
              {book.blurb}
            </p>

            <ReadingLogForm
              key={book.id}
              book={book}
              onDone={() => onOpenChange(false)}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
