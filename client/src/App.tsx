import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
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
import { Shelf } from "@/components/sections/Shelf";
import { Toaster } from "@/components/ui/sonner";
import { useReadingLog } from "@/context/reading-log-context";
import { useHashRoute } from "@/hooks/use-hash-route";
import { ReadingLogDialogProvider } from "@/providers/ReadingLogDialogProvider";
import { ReadingLogProvider } from "@/providers/ReadingLogProvider";

function AppContent() {
  const { status, error, books, retry } = useReadingLog();
  const { hash } = useHashRoute();

  if (status === "loading") return <LibraryLoading />;
  if (status === "error") return <LibraryError message={error} onRetry={retry} />;
  if (books.length === 0) return <LibraryEmpty />;

  return (
    <>
      <RouteScrollManager hash={hash} homeReady={status === "ready"} />
      <SkipLink />

      <AnnouncementBar />
      <SiteHeader />

      <main id="main" tabIndex={-1}>
        <Hero />
        <Shelf />
        <ProgressOverview />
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
