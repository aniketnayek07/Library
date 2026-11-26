import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CatalogSearchFeedback } from "@/components/explore/CatalogSearchFeedback";

function renderFeedback(
  overrides: Partial<ComponentProps<typeof CatalogSearchFeedback>> = {},
) {
  return render(
    <CatalogSearchFeedback
      status="success"
      error={null}
      inputQuery=""
      activeQuery=""
      category="all"
      totalResults={0}
      onRetry={vi.fn()}
      onViewResults={vi.fn()}
      {...overrides}
    />,
  );
}

describe("CatalogSearchFeedback", () => {
  it("shows the default guidance before a search", () => {
    renderFeedback();

    expect(
      screen.getByText(
        "Search by title, author, or subject. Results come from the Open Library catalogue.",
      ),
    ).toBeInTheDocument();
  });

  it("shows searching immediately when the input differs from the active query", () => {
    renderFeedback({ inputQuery: "The Hobbit", activeQuery: "" });

    expect(
      screen.getByText("Searching the Open Library catalogue…"),
    ).toBeInTheDocument();
  });

  it("reports the result count and offers a results jump", async () => {
    const user = userEvent.setup();
    const onViewResults = vi.fn();

    renderFeedback({
      inputQuery: "The Hobbit",
      activeQuery: "The Hobbit",
      totalResults: 14,
      onViewResults,
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "14 results for “The Hobbit”.",
    );

    await user.click(screen.getByRole("button", { name: "View results" }));

    expect(onViewResults).toHaveBeenCalledTimes(1);
  });

  it("uses a singular result label", () => {
    renderFeedback({
      inputQuery: "Piranesi",
      activeQuery: "Piranesi",
      totalResults: 1,
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "1 result for “Piranesi”.",
    );
  });

  it("reports empty results near the search field", () => {
    renderFeedback({
      inputQuery: "no such book",
      activeQuery: "no such book",
      totalResults: 0,
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "No results for “no such book”.",
    );
    expect(
      screen.getByRole("button", { name: "View the catalogue" }),
    ).toBeInTheDocument();
  });

  it("shows an inline error and retries the search", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    renderFeedback({
      status: "error",
      error: "The Open Library catalogue is temporarily unavailable.",
      inputQuery: "Dune",
      activeQuery: "Dune",
      onRetry,
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "The Open Library catalogue is temporarily unavailable.",
    );

    await user.click(screen.getByRole("button", { name: "Retry search" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("describes category-only searches", () => {
    renderFeedback({
      category: "fiction",
      totalResults: 111,
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "111 results for fiction.",
    );
  });
});
