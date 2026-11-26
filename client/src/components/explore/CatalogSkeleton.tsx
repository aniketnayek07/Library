interface CatalogSkeletonProps {
  count?: number;
}

export function CatalogSkeleton({ count = 6 }: CatalogSkeletonProps) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-[22px] border border-line bg-surface p-3 shadow-soft"
          style={{ animationDelay: `${index * 90}ms` }}
        >
          <div className="aspect-[3/4] rounded-[16px] bg-forest/8" />
          <div className="px-2 pt-5 pb-3">
            <div className="h-2.5 w-24 rounded-full bg-forest/10" />
            <div className="mt-4 h-6 w-[76%] rounded-full bg-forest/10" />
            <div className="mt-2 h-3 w-1/2 rounded-full bg-forest/8" />
            <div className="mt-5 flex gap-2">
              <div className="h-6 w-16 rounded-full bg-forest/8" />
              <div className="h-6 w-20 rounded-full bg-forest/8" />
            </div>
            <div className="mt-6 h-9 w-full rounded-full bg-forest/8" />
          </div>
        </div>
      ))}
    </div>
  );
}
