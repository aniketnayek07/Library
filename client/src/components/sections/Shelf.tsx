import { SectionHeading } from "@/components/common/SectionHeading";
import { CategorySection } from "@/components/sections/CategorySection";
import { useReadingLog } from "@/context/reading-log-context";
import { countWord } from "@/lib/format";

export function Shelf() {
  const { stats } = useReadingLog();

  return (
    <section
      id="shelf"
      aria-labelledby="shelf-heading"
      className="section-shell border-t border-line/70"
    >
      <div className="container-editorial">
        <SectionHeading
          index="02"
          eyebrow="The shelf"
          titleId="shelf-heading"
          title={
            <>
              Two shelves.
              <br />
              <em className="font-light italic">
                {countWord(stats.booksTotal)}{" "}
                {stats.booksTotal === 1 ? "invitation" : "invitations"}.
              </em>
            </>
          }
          note="Move between fiction and nonfiction as the mood takes you. Every page counts toward the same season."
        />

        <div className="mt-14 space-y-16 sm:space-y-20">
          <CategorySection category="fiction" index="01" />
          <CategorySection category="nonfiction" index="02" />
        </div>
      </div>
    </section>
  );
}
