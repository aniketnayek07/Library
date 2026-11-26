import { cn } from "@/lib/utils";

export type CatalogCategory = "all" | "fiction" | "nonfiction";

const CATEGORIES: { value: CatalogCategory; label: string }[] = [
  { value: "all", label: "All books" },
  { value: "fiction", label: "Fiction" },
  { value: "nonfiction", label: "Nonfiction" },
];

interface CatalogFiltersProps {
  value: CatalogCategory;
  onChange: (value: CatalogCategory) => void;
}

export function CatalogFilters({ value, onChange }: CatalogFiltersProps) {
  return (
    <div className="mt-5 flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
      <div
        role="group"
        aria-label="Filter catalogue by category"
        className="flex flex-wrap gap-2"
      >
        {CATEGORIES.map((category) => {
          const isActive = value === category.value;

          return (
            <button
              key={category.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange(category.value)}
              className={cn(
                "rounded-full border px-4 py-2 text-[0.625rem] font-semibold tracking-[0.13em] uppercase transition-all duration-200",
                isActive
                  ? "border-forest bg-forest text-cream shadow-[0_10px_22px_-16px_rgba(22,56,44,0.8)]"
                  : "border-line bg-paper/70 text-ink-soft hover:border-forest/30 hover:bg-surface hover:text-forest",
              )}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      <p className="text-[0.625rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
        Categories use Open Library subjects
      </p>
    </div>
  );
}
