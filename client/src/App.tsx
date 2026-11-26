import { ExplorePage } from "@/components/explore/ExplorePage";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import {
  LibraryEmpty,
  LibraryError,
  LibraryLoading,
} from "@/components/layout/LibraryStates";
import { RouteScrollManager } from "@/components/layout/RouteScrollManager";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Hero } from "@/components/sections/Hero";
import { ProgressOverview } from "@/components/sections/ProgressOverview";
import { ReadingRoom } from "@/components/sections/ReadingRoom";
import { Shelf } from "@/components/sections/Shelf";
import { Toaster } from "@/components/ui/sonner";
import { useReadingLog } from "@/context/reading-log-context";
import { useHashRoute } from "@/hooks/use-hash-route";
import { ReadingLogDialogProvider } from "@/providers/ReadingLogDialogProvider";
import { ReadingLogProvider } from "@/providers/ReadingLogProvider";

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
        <a href="#main" className="skip-link">
          Skip to content
        </a>

        <AnnouncementBar />
        <SiteHeader />
        <ExplorePage />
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
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <AnnouncementBar />
      <SiteHeader />

      <main id="main">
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
