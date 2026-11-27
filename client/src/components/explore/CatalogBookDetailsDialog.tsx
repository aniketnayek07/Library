import { useEffect, useState, type ReactNode } from "react";
import { AlertCircle, ArrowUpRight, Loader2, RotateCcw } from "lucide-react";
import type { CatalogBook, CatalogWork } from "@foxglove/shared";

import { AddToShelfPanel } from "@/components/explore/AddToShelfPanel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ApiRequestError,
  getApiErrorMessage,
  getCatalogWork,
} from "@/lib/api";

interface CatalogBookDetailsDialogProps {
  book: CatalogBook | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAfterClose?: () => void;
}

type DetailsStatus = "loading" | "success" | "error";

interface DetailsError {
  code: string;
  message: string;
}

function fallbackAuthors(book: CatalogBook) {
  return book.authors.length > 0
    ? book.authors.join(", ")
    : "Author unknown";
}

function coverSource(
  book: CatalogBook,
  details: CatalogWork | null,
  coverFailed: boolean,
) {
  if (coverFailed) return "/covers/placeholder.svg";
  return details?.coverUrl ?? book.coverUrl ?? "/covers/placeholder.svg";
}

function errorHeading(code: string) {
  if (code === "NETWORK_ERROR" || code === "API_TIMEOUT") {
    return {
      eyebrow: "Connection",
      title: "The library is out of reach.",
    };
  }

  if (code === "CATALOG_WORK_NOT_FOUND") {
    return {
      eyebrow: "Open Library",
      title: "This work is no longer in the catalogue.",
    };
  }

  if (code === "CATALOG_TIMEOUT" || code === "CATALOG_RATE_LIMITED") {
    return {
      eyebrow: "Open Library",
      title: "The catalogue is taking a pause.",
    };
  }

  return {
    eyebrow: "The catalogue",
    title: "We couldn't open this book.",
  };
}

function MetadataItem({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-[0.58rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
        {label}
      </dt>
      <dd className="mt-1.5 text-sm leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

function DetailsSkeleton({ book }: { book: CatalogBook }) {
  return (
    <>
      <DialogTitle className="sr-only">
        Loading details for {book.title}
      </DialogTitle>
      <DialogDescription className="sr-only">
        Fetching catalogue metadata.
      </DialogDescription>
      <div className="grid md:grid-cols-[300px_minmax(0,1fr)]" aria-hidden="true">
        <div className="hidden bg-paper-deep p-6 md:block">
          <div className="aspect-[3/4] animate-pulse rounded-[12px] bg-forest/8" />
        </div>
        <div className="p-6 sm:p-8">
          <div className="animate-pulse">
            <div className="h-3 w-28 rounded-full bg-gold/20" />
            <div className="mt-6 h-10 w-4/5 rounded-[16px] bg-forest/10" />
            <div className="mt-3 h-4 w-1/2 rounded-full bg-forest/8" />
            <div className="mt-7 h-3 w-24 rounded-full bg-forest/8" />
            <div className="mt-4 space-y-2.5">
              <div className="h-3 w-full rounded-full bg-forest/8" />
              <div className="h-3 w-[92%] rounded-full bg-forest/8" />
              <div className="h-3 w-[76%] rounded-full bg-forest/8" />
            </div>
            <div className="mt-8 grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <div key={item}>
                  <div className="h-2.5 w-16 rounded-full bg-forest/8" />
                  <div className="mt-2 h-3 w-24 rounded-full bg-forest/8" />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-8 flex items-center gap-2 text-xs text-ink-soft">
            <Loader2 className="size-3.5 animate-spin" />
            Fetching catalogue details…
          </div>
        </div>
      </div>
    </>
  );
}

function DetailsErrorState({
  book,
  error,
  onRetry,
}: {
  book: CatalogBook;
  error: DetailsError;
  onRetry: () => void;
}) {
  const copy = errorHeading(error.code);
  const authors = fallbackAuthors(book);

  return (
    <div className="grid md:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="hidden bg-paper-deep p-6 md:block">
        <img
          src={coverSource(book, null, false)}
          alt={
            book.coverUrl
              ? `Cover of ${book.title}`
              : `Placeholder cover for ${book.title}`
          }
          className="w-full rounded-[10px] shadow-soft"
        />
      </aside>

      <div className="p-6 sm:p-8">
        <p className="eyebrow text-gold-ink">{copy.eyebrow}</p>
        <DialogTitle className="mt-3 text-[clamp(2rem,4vw,2.7rem)] leading-[1.04]">
          {book.title}
        </DialogTitle>
        <DialogDescription className="mt-1">{authors}</DialogDescription>

        <div
          role="alert"
          className="mt-7 rounded-[18px] border border-rust/20 bg-rust/[0.06] p-5"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-rust" />
            <div>
              <p className="font-display text-lg text-ink">{copy.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {error.message}
              </p>
            </div>
          </div>
        </div>

        <Button type="button" className="mt-6" onClick={onRetry}>
          <RotateCcw className="size-4" />
          Try again
        </Button>
      </div>
    </div>
  );
}

function DetailsContent({
  book,
  details,
  coverFailed,
  onCoverError,
}: {
  book: CatalogBook;
  details: CatalogWork;
  coverFailed: boolean;
  onCoverError: () => void;
}) {
  const authors =
    details.authors.length > 0 ? details.authors.join(", ") : fallbackAuthors(book);
  const publicationYear = details.publicationYear ?? book.publicationYear;
  const subjects = details.subjects.length > 0 ? details.subjects : book.subjects;
  const cover = coverSource(book, details, coverFailed);
  const description =
    details.description?.trim() ||
    "No description is available for this work.";

  return (
    <div className="grid md:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="hidden bg-paper-deep p-6 md:block">
        <div className="sticky top-0">
          <p className="eyebrow text-[0.55rem] text-gold-ink">
            Open Library
          </p>
          <div className="mt-5 aspect-[3/4] overflow-hidden rounded-[12px] bg-surface shadow-[0_24px_44px_-24px_rgba(23,42,33,0.45)]">
            <img
              src={cover}
              alt={
                cover === "/covers/placeholder.svg"
                  ? `Placeholder cover for ${details.title}`
                  : `Cover of ${details.title}`
              }
              onError={onCoverError}
              className="size-full object-cover"
            />
          </div>
          <p className="mt-4 text-[0.625rem] leading-relaxed text-ink-soft">
            A catalogue edition from the Open Library work record.
          </p>
        </div>
      </aside>

      <div className="p-6 sm:p-8">
        <div className="flex items-start gap-4 md:block">
          <img
            src={cover}
            alt=""
            onError={onCoverError}
            className="w-20 shrink-0 rounded-[7px] shadow-[0_12px_24px_-14px_rgba(23,42,33,0.5)] md:hidden"
          />
          <div>
            <p className="eyebrow text-gold-ink">Catalogue details</p>
            <DialogTitle className="mt-3 text-[clamp(2.1rem,4.5vw,3.15rem)] leading-[1.02]">
              {details.title}
            </DialogTitle>
            <DialogDescription className="mt-2 text-[0.95rem]">
              {authors}
            </DialogDescription>
          </div>
        </div>

        <p className="mt-6 max-w-2xl text-sm leading-[1.8] text-ink-soft">
          {description}
        </p>

        <AddToShelfPanel
          book={book}
          editionKey={details.editionKey}
          pageCount={details.pageCount}
        />

        <dl className="mt-7 grid gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-2">
          <MetadataItem label="Published">
            {details.publishedDate ?? publicationYear ?? "Unknown"}
          </MetadataItem>
          <MetadataItem label="Publisher">
            <span className={details.publisher ? "text-ink" : "text-ink-soft"}>
              {details.publisher ?? "Not available"}
            </span>
          </MetadataItem>
          <MetadataItem label="ISBN-13">
            <span
              className={
                details.isbn13 || book.isbn ? "text-ink" : "text-ink-soft"
              }
            >
              {details.isbn13 ?? book.isbn ?? "Not available"}
            </span>
          </MetadataItem>
          <MetadataItem label="ISBN-10">
            <span className={details.isbn10 ? "text-ink" : "text-ink-soft"}>
              {details.isbn10 ?? "Not available"}
            </span>
          </MetadataItem>
          <MetadataItem label="Pages">
            <span className={details.pageCount ? "text-ink" : "text-ink-soft"}>
              {details.pageCount ?? "Not available"}
            </span>
          </MetadataItem>
          <MetadataItem label="Language">
            <span className={details.language ? "text-ink" : "text-ink-soft"}>
              {details.language ?? "Not available"}
            </span>
          </MetadataItem>
          <MetadataItem label="Edition">
            <span className={details.editionKey ? "text-ink" : "text-ink-soft"}>
              {details.editionKey ?? "Not available"}
            </span>
          </MetadataItem>
          <MetadataItem label="Work key">{details.workKey}</MetadataItem>
        </dl>

        <p className="mt-4 text-[0.65rem] leading-relaxed text-ink-soft">
          Edition metadata comes from the selected Open Library edition. Page
          counts are only shown when the edition provides a verified value.
        </p>

        <div className="mt-6 border-t border-line pt-5">
          <p className="eyebrow text-ink-soft">Subjects</p>
          {subjects.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {subjects.slice(0, 12).map((subject) => (
                <li
                  key={subject}
                  className="rounded-full border border-line bg-paper/70 px-3 py-1.5 text-[0.625rem] font-medium text-ink-soft"
                >
                  {subject}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">
              No subject information is available for this work.
            </p>
          )}
        </div>

        <a
          href={details.openLibraryUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-forest transition-colors hover:text-gold-ink"
        >
          View the work on Open Library
          <ArrowUpRight className="size-4" />
        </a>
      </div>
    </div>
  );
}

function CatalogBookDetailsContent({ book }: { book: CatalogBook }) {
  const [status, setStatus] = useState<DetailsStatus>("loading");
  const [details, setDetails] = useState<CatalogWork | null>(null);
  const [error, setError] = useState<DetailsError | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setStatus("loading");
    setDetails(null);
    setError(null);
    setCoverFailed(false);

    void (async () => {
      try {
        const result = await getCatalogWork(
          book.workKey,
          controller.signal,
          book.isbn,
        );
        if (!active) return;

        setDetails(result);
        setStatus("success");
      } catch (cause) {
        if (!active || controller.signal.aborted) return;

        setError({
          code: cause instanceof ApiRequestError ? cause.code : "UNKNOWN",
          message: getApiErrorMessage(cause),
        });
        setStatus("error");
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [book.workKey, book.isbn, retryToken]);

  if (status === "loading") return <DetailsSkeleton book={book} />;

  if (status === "error" || !details) {
    return (
      <DetailsErrorState
        book={book}
        error={
          error ?? {
            code: "UNKNOWN",
            message: "The book details could not be loaded.",
          }
        }
        onRetry={() => setRetryToken((current) => current + 1)}
      />
    );
  }

  return (
    <DetailsContent
      book={book}
      details={details}
      coverFailed={coverFailed}
      onCoverError={() => setCoverFailed(true)}
    />
  );
}

export function CatalogBookDetailsDialog({
  book,
  open,
  onOpenChange,
  onAfterClose,
}: CatalogBookDetailsDialogProps) {
  if (!book) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-1.5rem)] max-w-[min(1040px,calc(100vw-1.5rem))] overflow-y-auto p-0 sm:max-w-[min(1040px,calc(100vw-2rem))]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onAfterClose?.();
        }}
      >
        <CatalogBookDetailsContent key={book.workKey} book={book} />
      </DialogContent>
    </Dialog>
  );
}
