import { ProgressBar } from "@/components/common/ProgressBar";
import { ProgressRing } from "@/components/common/ProgressRing";
import { Reveal } from "@/components/common/Reveal";
import { SectionHeading } from "@/components/common/SectionHeading";
import { useReadingLog } from "@/context/reading-log-context";
import { cn } from "@/lib/utils";
import type { SeasonStats } from "@/types/reading";

function getSeasonNote(stats: SeasonStats) {
  const waiting =
    stats.booksTotal - stats.booksFinished - stats.booksInProgress;

  if (stats.booksTotal === 0) {
    return "Your shelf is waiting. Add a book to begin your season.";
  }

  if (stats.booksFinished === stats.booksTotal) {
    return "Every book finished. What a season it has been — and the shelf is still yours.";
  }

  if (stats.booksInProgress === 0) {
    return `${stats.booksFinished === 0 ? "Your season is just beginning" : `${stats.booksFinished} finished`}. ${waiting} ${waiting === 1 ? "book is" : "books are"} waiting for a first page.`;
  }

  if (waiting === 0) {
    return `${stats.booksFinished} finished, ${stats.booksInProgress} in progress. Every book has found a reader.`;
  }

  return `${stats.booksFinished} finished, ${stats.booksInProgress} in progress, ${waiting} waiting. A little reading every day adds up.`;
}

export function ProgressOverview() {
  const { stats } = useReadingLog();

  const statsItems = [
    {
      label: "Books finished",
      value: String(stats.booksFinished),
      suffix: `of ${stats.booksTotal}`,
      detail:
        stats.booksFinished === stats.booksTotal && stats.booksTotal > 0
          ? "The whole shelf"
          : "The shelf is filling up",
    },
    {
      label: "Books underway",
      value: String(stats.booksInProgress),
      suffix: "in progress",
      detail:
        stats.booksInProgress === 0
          ? "Ready when you are"
          : "Between the first and last page",
    },
    {
      label: "Pages to go",
      value: stats.pagesRemaining.toLocaleString("en-GB"),
      suffix: "remaining",
      detail: "Left across the season shelf",
    },
    {
      label: "Books on the shelf",
      value: String(stats.booksTotal),
      suffix: "in total",
      detail: "Across fiction and nonfiction",
    },
  ];

  return (
    <section
      id="progress"
      aria-labelledby="progress-heading"
      className="section-shell"
    >
      <div className="container-editorial">
        <SectionHeading
          index="01"
          eyebrow="Your season"
          titleId="progress-heading"
          title={
            <>
              A good beginning,
              <br />
              <em className="font-light italic">with pages to go.</em>
            </>
          }
          note={getSeasonNote(stats)}
        />

        <Reveal className="mt-10" delay={70}>
          <div className="forest-panel px-5 py-8 sm:px-8 sm:py-10 lg:px-11 lg:py-12">
            <div className="relative z-10 grid gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-14">
              <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center lg:flex-col lg:items-start">
                <ProgressRing
                  value={stats.overallPercent}
                  size={196}
                  strokeWidth={4.5}
                  trackClassName="text-cream/15"
                  barClassName="text-gold-soft"
                  label={`${stats.overallPercent}% of the reading challenge complete`}
                >
                  <span className="flex flex-col items-center">
                    <span className="font-display text-[3.4rem] leading-none tracking-[-0.045em] text-cream">
                      {stats.overallPercent}
                      <span className="text-2xl text-cream/70">%</span>
                    </span>
                    <span className="eyebrow mt-2 text-[0.55rem] text-cream/70">
                      of the challenge
                    </span>
                  </span>
                </ProgressRing>

                <div>
                  <p className="eyebrow text-cream/70">
                    Pages turned this season
                  </p>
                  <p className="mt-2 font-display text-[2.4rem] leading-none tracking-[-0.035em] text-cream">
                    {stats.pagesRead.toLocaleString("en-GB")}
                    <span className="ml-2 font-sans text-xs font-medium tracking-normal text-cream/65">
                      of {stats.totalPages.toLocaleString("en-GB")}
                    </span>
                  </p>
                  <p className="mt-3 flex items-center gap-2 text-xs text-cream/70">
                    <span className="size-1.5 rounded-full bg-gold-soft" />
                    {stats.booksFinished} finished ·{" "}
                    {stats.booksInProgress} in progress
                  </p>
                </div>
              </div>

              <div>
                <div className="grid grid-cols-2 border-t border-cream/12">
                  {statsItems.map((item, index) => (
                    <div
                      key={item.label}
                      className={cn(
                        "py-5 sm:py-6",
                        index < 2 && "border-b border-cream/12",
                        index % 2 === 0 && "pr-4 sm:pr-6",
                        index % 2 === 1 &&
                          "border-l border-cream/12 pl-4 sm:pl-6",
                      )}
                    >
                      <p className="text-[0.58rem] font-semibold tracking-[0.16em] text-cream/65 uppercase">
                        {item.label}
                      </p>
                      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 font-display text-[2.15rem] leading-none tracking-[-0.03em] text-cream sm:text-[2.4rem]">
                        {item.value}
                        <span className="font-sans text-[0.6875rem] font-medium tracking-[0.02em] text-cream/65">
                          {item.suffix}
                        </span>
                      </p>
                      <p className="mt-2 text-[0.6875rem] text-cream/65">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 grid gap-5 border-t border-cream/12 pt-6 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="eyebrow text-[0.58rem] text-cream/70">
                        Fiction
                      </span>
                      <span className="font-display text-sm text-gold-soft">
                        {stats.fiction.percent}%
                      </span>
                    </div>
                    <ProgressBar
                      value={stats.fiction.percent}
                      className="mt-2.5 bg-cream/12"
                      barClassName="bg-gold-soft"
                      label="Fiction reading progress"
                    />
                    <p className="mt-2 text-[0.625rem] text-cream/65">
                      {stats.fiction.read} of {stats.fiction.total} pages
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="eyebrow text-[0.58rem] text-cream/70">
                        Nonfiction
                      </span>
                      <span className="font-display text-sm text-sage">
                        {stats.nonfiction.percent}%
                      </span>
                    </div>
                    <ProgressBar
                      value={stats.nonfiction.percent}
                      className="mt-2.5 bg-cream/12"
                      barClassName="bg-sage"
                      label="Nonfiction reading progress"
                    />
                    <p className="mt-2 text-[0.625rem] text-cream/65">
                      {stats.nonfiction.read} of {stats.nonfiction.total} pages
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
