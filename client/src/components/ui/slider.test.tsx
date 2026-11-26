import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Slider } from "@/components/ui/slider";

describe("Slider", () => {
  it("puts the accessible label on the slider thumb", () => {
    render(
      <Slider
        aria-label="Reading progress for The Hobbit"
        min={0}
        max={310}
        value={[20]}
      />,
    );

    expect(screen.getByRole("slider")).toHaveAttribute(
      "aria-label",
      "Reading progress for The Hobbit",
    );
  });
});
