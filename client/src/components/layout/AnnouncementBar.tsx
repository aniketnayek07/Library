import { ArrowUpRight } from "lucide-react";

import { useReadingLog } from "@/context/reading-log-context";
import { SEASON } from "@/data/books";

export function AnnouncementBar() {
  const { stats, status } = useReadingLog();

  return (
    <div className="hidden bg-forest-deep text-cream md:block">
      <div className="container-editorial flex h-9 items-center justify-between gap-6 text-[0.58rem] font-semibold tracking-[0.15em] uppercase">
        <p className="flex items-center gap-2.5 text-cream/80">
          <span className="size-1.5 rounded-full bg-gold-soft" />
          The {SEASON.year} reading challenge is open
        </p>

        <div className="flex items-center gap-6 text-cream/65">
          <span>
            {status === "ready" ? (
              <>
                {stats.booksTotal} books ·{" "}
                {stats.totalPages.toLocaleString("en-GB")} pages · Ends{" "}
                {SEASON.ends}
              </>
            ) : (
              <>Books, shelves, and a season of reading</>
            )}
          </span>
          <a
            href="#progress"
            className="inline-flex items-center gap-1.5 text-cream/75 transition-colors hover:text-gold-soft"
          >
            How it works
            <ArrowUpRight className="size-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
