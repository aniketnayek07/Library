import { BookOpenText, RefreshCw } from "lucide-react";

import { BrandMark } from "@/components/common/BrandMark";
import { Button } from "@/components/ui/button";

export function LibraryLoading() {
  return (
    <div
      className="min-h-dvh bg-paper"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading your library…</span>

      <div className="border-b border-line/60">
        <div className="container-editorial flex h-[76px] items-center justify-between">
          <BrandMark />
          <div className="h-8 w-32 animate-pulse rounded-full bg-forest/10" />
        </div>
      </div>

      <main id="main" tabIndex={-1}>
        <section className="hero-surface" aria-hidden="true">
          <div className="container-editorial">
            <div className="grid items-center gap-14 pt-14 pb-20 sm:pt-20 lg:grid-cols-[1.04fr_0.96fr] lg:gap-6 lg:pt-24 lg:pb-28">
              <div className="max-w-[640px] animate-pulse">
                <div className="h-3 w-48 rounded-full bg-forest/10" />
                <div className="mt-8 space-y-4">
                  <div className="h-14 w-[86%] rounded-[18px] bg-forest/10" />
                  <div className="h-14 w-[64%] rounded-[18px] bg-forest/10" />
                  <div className="h-10 w-[52%] rounded-[16px] bg-gold/15" />
                </div>
                <div className="mt-8 space-y-3">
                  <div className="h-3 w-full max-w-[500px] rounded-full bg-forest/8" />
                  <div className="h-3 w-[78%] max-w-[420px] rounded-full bg-forest/8" />
                </div>
                <div className="mt-9 flex gap-3">
                  <div className="h-12 w-44 rounded-full bg-forest/10" />
                  <div className="h-12 w-36 rounded-full bg-forest/8" />
                </div>
              </div>

              <div className="relative mx-auto w-full max-w-[390px]">
                <div className="ml-auto aspect-[3/4] w-[72%] animate-pulse rounded-[18px] bg-surface shadow-soft" />
                <div className="absolute right-0 bottom-0 w-[82%] animate-pulse rounded-[18px] border border-line bg-surface/95 p-5 shadow-card">
                  <div className="h-2.5 w-24 rounded-full bg-forest/10" />
                  <div className="mt-4 h-6 w-[80%] rounded-full bg-forest/10" />
                  <div className="mt-2 h-3 w-[46%] rounded-full bg-forest/8" />
                  <div className="mt-5 h-1.5 w-full rounded-full bg-forest/10" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section-shell" aria-hidden="true">
          <div className="container-editorial">
            <div className="h-3 w-32 animate-pulse rounded-full bg-gold/20" />
            <div className="mt-5 h-12 w-[min(100%,420px)] animate-pulse rounded-[18px] bg-forest/10" />
            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="animate-pulse rounded-[22px] border border-line bg-surface p-3 shadow-soft"
                  style={{ animationDelay: `${index * 120}ms` }}
                >
                  <div className="aspect-[3/4] rounded-[16px] bg-forest/8" />
                  <div className="px-2 pt-5 pb-2">
                    <div className="h-2.5 w-20 rounded-full bg-forest/10" />
                    <div className="mt-4 h-6 w-[72%] rounded-full bg-forest/10" />
                    <div className="mt-2 h-3 w-1/2 rounded-full bg-forest/8" />
                    <div className="mt-6 h-1.5 w-full rounded-full bg-forest/10" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

interface LibraryErrorProps {
  message: string | null;
  onRetry: () => void;
}

export function LibraryError({ message, onRetry }: LibraryErrorProps) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="grid min-h-dvh place-items-center bg-paper px-5 py-12"
    >
      <div className="w-full max-w-xl rounded-[26px] border border-line bg-surface p-7 shadow-card sm:p-10">
        <BrandMark />

        <p className="eyebrow mt-9 text-gold-ink">The library is quiet</p>
        <h1 className="mt-3 text-[clamp(2.2rem,5vw,3rem)] leading-[1.05] tracking-[-0.035em] text-ink">
          We couldn&apos;t reach
          <br />
          <em className="font-light italic">your reading shelf.</em>
        </h1>

        <p className="mt-5 max-w-md text-sm leading-[1.75] text-ink-soft">
          {message ??
            "The library catalogue is unavailable right now. Please try again in a moment."}
        </p>

        <Button size="lg" className="mt-7" onClick={onRetry}>
          <RefreshCw className="size-4" />
          Try again
        </Button>

        <p className="mt-5 text-xs leading-relaxed text-ink-soft">
          If this keeps happening, make sure the library server is running and
          that the reading database is available.
        </p>
      </div>
    </main>
  );
}

export function LibraryEmpty() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="grid min-h-dvh place-items-center bg-paper px-5 py-12"
    >
      <div className="w-full max-w-xl rounded-[26px] border border-line bg-surface p-7 text-center shadow-card sm:p-10">
        <span className="mx-auto grid size-14 place-items-center rounded-full border border-line-strong bg-surface-soft text-gold-ink">
          <BookOpenText className="size-6" />
        </span>
        <p className="eyebrow mt-7 text-gold-ink">A fresh shelf</p>
        <h1 className="mt-3 text-[clamp(2.2rem,5vw,3rem)] leading-[1.05] tracking-[-0.035em] text-ink">
          Your library is
          <br />
          <em className="font-light italic">waiting for a book.</em>
        </h1>
        <p className="mx-auto mt-5 max-w-md text-sm leading-[1.75] text-ink-soft">
          The catalogue is connected, but there are no books on the shelf yet.
          New titles will appear here as soon as they are added.
        </p>
      </div>
    </main>
  );
}
