import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CatalogBook } from "@foxglove/shared";

import { CatalogBookCard } from "@/components/explore/CatalogBookCard";
import { CatalogGrid } from "@/components/explore/CatalogGrid";

const BOOK: CatalogBook = {
  workKey: "/works/OL123W",
  title: "A Catalogue Book",
  authors: ["A. Reader"],
  publicationYear: 2001,
  coverId: null,
  coverUrl: null,
  isbn: null,
  subjects: ["Fiction", "Essays", "Travel"],
  openLibraryUrl: "https://openlibrary.org/works/OL123W",
};

describe("catalogue states", () => {
  it("shows skeletons while catalogue results load", () => {
    const { container } = render(
      <CatalogGrid
        books={[]}
        isLoading
        query=""
        category="all"
        onClear={vi.fn()}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText("Loading catalogue results…")).toBeInTheDocument();
    expect(container.querySelectorAll(".animate-pulse")).toHaveLength(6);
  });

  it("renders a real catalogue book with its metadata", () => {
    render(<CatalogBookCard book={BOOK} onSelect={vi.fn()} />);

    expect(
      screen.getByRole("heading", { name: "A Catalogue Book" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("A. Reader").length).toBeGreaterThan(0);
    expect(screen.getByText("2001")).toBeInTheDocument();
    expect(screen.getByText("Fiction")).toBeInTheDocument();
    expect(screen.getByText("Essays")).toBeInTheDocument();
    expect(screen.queryByText("Travel")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /view a catalogue book on open library/i,
      }),
    ).toHaveAttribute("href", "https://openlibrary.org/works/OL123W");
    expect(
      screen.getByAltText(/placeholder cover for a catalogue book/i),
    ).toHaveAttribute("src", "/covers/placeholder.svg");
  });

  it("uses an honest author fallback when metadata has no authors", () => {
    render(
      <CatalogBookCard
        book={{ ...BOOK, authors: [] }}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText("Author unknown")).toBeInTheDocument();
  });

  it("shows an API error state with retry", () => {
    const onRetry = vi.fn();

    render(
      <CatalogGrid
        books={[]}
        isLoading={false}
        errorMessage="The catalogue is unavailable."
        query=""
        category="all"
        onClear={vi.fn()}
        onRetry={onRetry}
        onSelect={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: /the catalogue is out of reach/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("opens details from a catalogue card", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(<CatalogBookCard book={BOOK} onSelect={onSelect} />);

    await user.click(
      screen.getByRole("button", { name: /^view details$/i }),
    );

    expect(onSelect).toHaveBeenCalledWith(BOOK, expect.any(HTMLButtonElement));
  });
});
