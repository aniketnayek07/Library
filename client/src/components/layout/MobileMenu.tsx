import { ArrowUpRight, Menu, X } from "lucide-react";

import { BrandMark } from "@/components/common/BrandMark";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NAVIGATION_ITEMS } from "@/data/navigation";
import { cn } from "@/lib/utils";

interface MobileMenuProps {
  progress: number | null;
  activeId: string;
}

export function MobileMenu({ progress, activeId }: MobileMenuProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Open navigation menu"
          className="grid size-11 place-items-center rounded-full border border-line-strong/80 bg-surface/40 text-forest transition-colors hover:border-forest/30 hover:bg-surface lg:hidden"
        >
          <Menu className="size-[18px]" strokeWidth={1.7} />
        </button>
      </DialogTrigger>

      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-none border-0 bg-paper p-0 text-ink shadow-none data-open:slide-in-from-top-2"
      >
        <DialogTitle className="sr-only">Foxglove Library menu</DialogTitle>
        <DialogDescription className="sr-only">
          Navigate to the challenge, shelf, Explore, reading room, or library
          details.
        </DialogDescription>

        <div className="flex min-h-[100dvh] flex-col px-5 py-5 sm:px-8">
          <div className="flex items-center justify-between">
            <DialogClose asChild>
              <a href="#top">
                <BrandMark />
                <span className="sr-only"> home</span>
              </a>
            </DialogClose>
            <DialogClose asChild>
              <button
                type="button"
                aria-label="Close navigation menu"
                className="grid size-11 place-items-center rounded-full border border-line-strong/80 text-forest transition-colors hover:border-forest/30 hover:bg-surface"
              >
                <X className="size-[18px]" strokeWidth={1.7} />
              </button>
            </DialogClose>
          </div>

          <nav aria-label="Mobile navigation" className="mt-14">
            {NAVIGATION_ITEMS.map((link, index) => {
              const isActive = activeId === link.id;

              return (
                <DialogClose key={link.href} asChild>
                  <a
                    href={link.href}
                    aria-current={isActive ? "page" : undefined}
                    className="group flex items-baseline gap-4 border-b border-line py-4"
                  >
                    <span
                      className={cn(
                        "font-display text-sm transition-colors duration-200",
                        isActive ? "text-gold-ink" : "text-gold-ink/65",
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={cn(
                        "font-display text-[2.15rem] leading-none tracking-[-0.03em] transition-colors duration-200 sm:text-[2.7rem]",
                        isActive
                          ? "text-forest"
                          : "text-ink group-hover:text-forest",
                      )}
                    >
                      {link.label}
                    </span>
                    <span
                      className={cn(
                        "ml-auto size-1.5 rounded-full bg-gold transition-opacity duration-200",
                        isActive ? "opacity-100" : "opacity-0",
                      )}
                      aria-hidden="true"
                    />
                    <ArrowUpRight className="size-4 text-ink-soft transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-forest" />
                  </a>
                </DialogClose>
              );
            })}
          </nav>

          <div className="mt-auto pt-12">
            <DialogClose asChild>
              <a
                href="#progress"
                className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-forest px-6 text-sm font-medium text-cream"
              >
                My reading log
                {progress !== null ? (
                  <span className="font-display text-base text-gold-soft">
                    {progress}%
                  </span>
                ) : null}
              </a>
            </DialogClose>
            <div className="mt-6 flex items-center justify-between text-[0.625rem] tracking-[0.13em] text-ink-soft uppercase">
              <span>Open today · 9am–7pm</span>
              <span>Est. 1926</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
