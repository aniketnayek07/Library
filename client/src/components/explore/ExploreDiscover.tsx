import { Bookmark, LibraryBig, Search } from "lucide-react";

import { Reveal } from "@/components/common/Reveal";
import { SectionHeading } from "@/components/common/SectionHeading";

const DISCOVER_CARDS = [
  {
    icon: Search,
    title: "Search the open catalogue",
    copy: "Look for a title, an author, or a subject and let the catalogue open a few doors.",
  },
  {
    icon: LibraryBig,
    title: "Move between collections",
    copy: "Fiction and nonfiction share one shelf here. Choose the mood and follow it.",
  },
  {
    icon: Bookmark,
    title: "Remember what catches your eye",
    copy: "A place for future favourites is being prepared, without touching your current shelf.",
  },
];

export function ExploreDiscover() {
  return (
    <section
      aria-labelledby="explore-discover-heading"
      className="section-shell border-t border-line/70"
    >
      <div className="container-editorial">
        <SectionHeading
          index="01"
          eyebrow="Discover"
          titleId="explore-discover-heading"
          title={
            <>
              A few ways
              <br />
              <em className="font-light italic">to wander.</em>
            </>
          }
          note="A good library is not only a place to find what you want. It is a place to find what you did not know you were looking for."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {DISCOVER_CARDS.map((card, index) => {
            const Icon = card.icon;

            return (
              <Reveal key={card.title} delay={index * 80}>
                <article className="group flex h-full flex-col rounded-[22px] border border-line bg-surface p-5 shadow-soft transition-[transform,box-shadow] duration-500 ease-editorial hover:-translate-y-1 hover:shadow-card sm:p-6">
                  <span className="grid size-11 place-items-center rounded-full border border-line-strong bg-paper text-gold-ink transition-colors duration-300 group-hover:border-forest/25 group-hover:bg-forest group-hover:text-gold-soft">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-6 font-display text-[1.45rem] leading-[1.15] tracking-[-0.02em] text-ink">
                    {card.title}
                  </h3>
                  <p className="mt-3 text-sm leading-[1.7] text-ink-soft">
                    {card.copy}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
