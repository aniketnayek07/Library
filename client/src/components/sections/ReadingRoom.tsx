import { useState } from "react";
import { Play, X } from "lucide-react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { FILM } from "@/data/books";

export function ReadingRoom() {
  const [open, setOpen] = useState(false);

  return (
    <section
      id="reading-room"
      aria-labelledby="reading-room-heading"
      className="reading-room section-shell"
    >
      <div className="container-editorial relative z-10">
        <div className="grid items-center gap-12 lg:grid-cols-[0.86fr_1.14fr] lg:gap-16">
          <div>
            <p className="eyebrow flex items-center gap-3 text-gold-soft">
              <span className="h-px w-11 bg-gold-soft/60" />
              03 — From the reading room
            </p>

            <h2
              id="reading-room-heading"
              className="mt-5 text-[clamp(2.35rem,4.2vw,3.65rem)] leading-[1.03] tracking-[-0.03em] text-cream"
            >
              A library is a place
              <br />
              <em className="font-light text-gold-soft italic">
                to begin again.
              </em>
            </h2>

            <p className="mt-6 max-w-[460px] text-[0.9375rem] leading-[1.75] text-cream/65">
              Before you turn another page, let our head librarian show you
              around the reading room — the quiet corners, the late-afternoon
              light, and the shelves we have set aside for this season's
              challenge.
            </p>

            <div className="mt-8 border-t border-cream/15 pt-6">
              <p className="font-display text-[1.55rem] leading-none text-gold-soft italic">
                Mara Ellison
              </p>
              <p className="eyebrow mt-2.5 text-[0.55rem] text-cream/65">
                Head Librarian · Foxglove Library
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.625rem] font-semibold tracking-[0.14em] text-cream/65 uppercase">
              <span>Filmed in the Reading Room</span>
              <span className="size-1 rounded-full bg-gold-soft/60" />
              <span>{FILM.duration}</span>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="video-frame group block w-full text-left focus-visible:outline-offset-4"
            >
              <span className="sr-only">
                Play the welcome film from Foxglove Library.{" "}
              </span>
              <img
                src={FILM.illustration}
                alt="Illustration of the Foxglove Library reading room: an arched window, a deep armchair, bookshelves and afternoon light."
                className="aspect-[4/3] w-full object-cover"
                loading="lazy"
              />

              <span
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest-deep/85 via-forest-deep/10 to-forest-deep/20"
                aria-hidden="true"
              />

              <span className="pointer-events-none absolute inset-0 grid place-items-center">
                <span className="play-halo relative grid size-[74px] place-items-center rounded-full bg-cream text-forest shadow-[0_20px_45px_-18px_rgba(0,0,0,0.7)] transition-transform duration-500 ease-editorial group-hover:scale-105 sm:size-[88px]">
                  <Play
                    className="ml-1 size-6 fill-current sm:size-7"
                    strokeWidth={1.4}
                  />
                </span>
              </span>

              <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
                <span>
                  <span className="eyebrow block text-[0.55rem] text-cream/80">
                    A short welcome
                  </span>
                  <span className="mt-1.5 block font-display text-xl leading-tight text-cream sm:text-2xl">
                    Pull up a chair.
                  </span>
                </span>
                <span className="rounded-full border border-cream/25 bg-forest-deep/25 px-3 py-1.5 text-[0.625rem] font-medium tracking-[0.12em] text-cream/80 backdrop-blur-sm">
                  {FILM.duration}
                </span>
              </span>
            </button>

            <p className="mt-4 text-center text-[0.625rem] tracking-[0.14em] text-cream/65 uppercase">
              A quiet film · Best with the sound off
            </p>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[calc(100dvh-1.5rem)] max-w-[min(1060px,calc(100vw-1.5rem))] overflow-y-auto border-cream/15 bg-forest-deep p-0 text-cream sm:max-w-[min(1060px,calc(100vw-2rem))]"
        >
          <DialogTitle className="sr-only">
            A welcome to Foxglove Library
          </DialogTitle>
          <DialogDescription className="sr-only">
            A short film filmed in the Foxglove Library reading room.
          </DialogDescription>

          <div className="relative">
            <DialogClose asChild>
              <button
                type="button"
                className="absolute top-4 right-4 z-20 grid size-10 place-items-center rounded-full border border-cream/20 bg-forest-deep/70 text-cream backdrop-blur-md transition-colors hover:bg-forest-deep hover:text-gold-soft"
              >
                <X className="size-4" />
                <span className="sr-only">Close the film</span>
              </button>
            </DialogClose>

            <VideoPlayer
              src={FILM.src}
              poster={FILM.poster}
              illustration={FILM.illustration}
            />
          </div>

          <details className="group border-t border-cream/10 px-5 py-3.5 sm:px-6">
            <summary className="cursor-pointer text-[0.625rem] font-semibold tracking-[0.14em] text-cream/65 uppercase transition-colors hover:text-gold-soft">
              Read the film transcript
            </summary>
            <div className="mt-3 max-w-3xl space-y-2.5 pb-2 text-sm leading-relaxed text-cream/70">
              <p>
                “Pull up a chair. Stay for a chapter.” A quiet room, a long
                table, and a shelf set aside for this autumn.
              </p>
              <p>
                “The Autumn Reading Challenge. A shelf of books. One season.”
                Fiction and nonfiction, chosen to take you somewhere new.
              </p>
              <p>
                “The reading room. A place to begin again.” Keep your place,
                follow your progress, and read at your own pace.
              </p>
              <p>
                “Autumn 2026. Your next chapter starts here.” The reading room
                is open. The shelf is waiting.
              </p>
              <p className="text-cream/70">
                Foxglove Library · The Autumn Reading Challenge · 2026
              </p>
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cream/10 px-5 py-4 sm:px-6">
            <p className="font-display text-lg text-cream">
              Welcome to Foxglove.
            </p>
            <p className="text-[0.625rem] tracking-[0.14em] text-cream/65 uppercase">
              Filmed in the Reading Room · Autumn 2026
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
