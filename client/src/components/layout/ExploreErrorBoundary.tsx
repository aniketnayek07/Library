import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

interface ExploreErrorBoundaryProps {
  children: ReactNode;
}

interface ExploreErrorBoundaryState {
  failed: boolean;
}

export class ExploreErrorBoundary extends Component<
  ExploreErrorBoundaryProps,
  ExploreErrorBoundaryState
> {
  state: ExploreErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ExploreErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error("The Explore catalogue failed to load.", error, info);
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main id="main" tabIndex={-1} className="hero-surface">
        <div className="container-editorial flex min-h-[68vh] items-center py-20">
          <div
            role="alert"
            className="w-full max-w-xl rounded-[26px] border border-line bg-surface p-7 shadow-card sm:p-9"
          >
            <p className="eyebrow text-gold-ink">The catalogue</p>
            <h1 className="mt-3 font-display text-[clamp(2.1rem,4vw,3rem)] leading-[1.04] tracking-[-0.03em] text-ink">
              The Explore catalogue{" "}
              <br />
              <em className="font-light italic">could not be opened.</em>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-ink-soft">
              A required part of the page did not load. Reload the page to try
              again.
            </p>
            <Button
              type="button"
              className="mt-6"
              onClick={() => window.location.reload()}
            >
              <RotateCcw className="size-4" />
              Reload the page
            </Button>
          </div>
        </div>
      </main>
    );
  }
}
