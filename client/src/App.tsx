import { lazy, Suspense } from "react";

import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { ExploreErrorBoundary } from "@/components/layout/ExploreErrorBoundary";
import {
  LibraryEmpty,
  LibraryError,
  LibraryLoading,
} from "@/components/layout/LibraryStates";
import { RouteScrollManager } from "@/components/layout/RouteScrollManager";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { Hero } from "@/components/sections/Hero";
import { ProgressOverview } from "@/components/sections/ProgressOverview";
import { ReadingRoom } from "@/components/sections/ReadingRoom";
import { Shelf } from "@/components/sections/Shelf";
import { Toaster } from "@/components/ui/sonner";
import { useReadingLog } from "@/context/reading-log-context";
import { useHashRoute } from "@/hooks/use-hash-route";
import { ReadingLogDialogProvider } from "@/providers/ReadingLogDialogProvider";
import { ReadingLogProvider } from "@/providers/ReadingLogProvider";

const ExplorePage = lazy(() =>
  import("@/components/explore/ExplorePage").then((module) => ({
    default: module.ExplorePage,
  })),
);

function ExploreLoading() {
  return (
    <main id="main" className="hero-surface" tabIndex={-1}>
      <div className="container-editorial flex min-h-[68vh] items-center py-20">
        <div role="status" aria-live="polite">
          <p className="eyebrow text-gold-ink">The catalogue</p>
          <p className="mt-4 font-display text-[clamp(2.1rem,4vw,3rem)] leading-[1.04] tracking-[-0.03em] text-ink">
            Opening the catalogue…
          </p>
          <p className="mt-4 text-sm text-ink-soft">
            A wider library, just past the shelf.
          </p>
        </div>
      </div>
    </main>
  );
}

function AppContent() {
  const { status, error, books, retry } = useReadingLog();
  const { route, hash } = useHashRoute();

  if (route === "explore") {
    return (
      <>
        <RouteScrollManager
          route={route}
          hash={hash}
          homeReady={status === "ready"}
        />
        <SkipLink />

        <AnnouncementBar />
        <SiteHeader />
        <ExploreErrorBoundary>
          <Suspense fallback={<ExploreLoading />}>
            <ExplorePage />
          </Suspense>
        </ExploreErrorBoundary>
        <SiteFooter />
      </>
    );
  }

  if (status === "loading") return <LibraryLoading />;
  if (status === "error") return <LibraryError message={error} onRetry={retry} />;
  if (books.length === 0) return <LibraryEmpty />;

  return (
    <>
      <RouteScrollManager
        route={route}
        hash={hash}
        homeReady={status === "ready"}
      />
      <SkipLink />

      <AnnouncementBar />
      <SiteHeader />

      <main id="main" tabIndex={-1}>
        <Hero />
        <ProgressOverview />
        <Shelf />
        <ReadingRoom />
      </main>

      <SiteFooter />
    </>
  );
}

export default function App() {
  return (
    <ReadingLogProvider>
      <ReadingLogDialogProvider>
        <AppContent />
        <Toaster position="bottom-right" closeButton />
      </ReadingLogDialogProvider>
    </ReadingLogProvider>
  );
}
