import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExploreErrorBoundary } from "@/components/layout/ExploreErrorBoundary";

function BrokenExplore(): never {
  throw new Error("Failed to fetch dynamically imported module");
}

describe("ExploreErrorBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a recoverable main landmark when Explore fails to load", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    render(
      <ExploreErrorBoundary>
        <BrokenExplore />
      </ExploreErrorBoundary>,
    );

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The Explore catalogue could not be opened.",
    );
    expect(
      screen.getByRole("button", { name: "Reload the page" }),
    ).toBeInTheDocument();
  });
});
