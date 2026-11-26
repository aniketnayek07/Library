import { Bookshelf } from "@/components/books/Bookshelf";
import { SectionHeading } from "@/components/common/SectionHeading";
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
          note="One wooden case, two shelves. Move between fiction and non-fiction as the mood takes you. Every page counts toward the same season."
        />

        <Bookshelf className="mt-14" />
      </div>
    </section>
  );
}
