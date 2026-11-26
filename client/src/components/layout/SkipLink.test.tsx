import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SkipLink } from "@/components/layout/SkipLink";

describe("SkipLink", () => {
  it("moves focus to the main landmark without changing the route", async () => {
    const user = userEvent.setup();
    window.location.hash = "#explore";

    render(
      <>
        <SkipLink />
        <main id="main" tabIndex={-1}>
          Catalogue content
        </main>
      </>,
    );

    await user.click(screen.getByRole("link", { name: "Skip to content" }));

    expect(screen.getByRole("main")).toHaveFocus();
    expect(window.location.hash).toBe("#explore");
  });
});
