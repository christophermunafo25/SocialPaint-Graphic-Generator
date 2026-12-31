import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import type { InsightChange } from "@/lib/insights/buildInsights";
import { ChangeBadge } from "./ChangeBadge";

describe("ChangeBadge (Delta pill)", () => {
  it("takes its Direction from the change, a new series reading Flat", () => {
    const cases: [InsightChange, string][] = [
      [{ direction: "up", percent: 18 }, "up"],
      [{ direction: "down", percent: 4 }, "down"],
      [{ direction: "flat", percent: 0 }, "flat"],
      [{ direction: "new" }, "flat"],
    ];
    for (const [change, direction] of cases) {
      const { container, unmount } = render(<ChangeBadge change={change} />);
      const pill = container.querySelector(".sp-in-delta") as HTMLElement;
      expect(pill.dataset.direction).toBe(direction);
      expect(!!pill.querySelector("svg")).toBe(direction !== "flat");
      unmount();
    }
  });

  it("shows the value with no sign and reads the direction in words", () => {
    const { container } = render(<ChangeBadge change={{ direction: "up", percent: 18 }} />);
    const shown = container.querySelector(".t-label-xs-caps") as HTMLElement;
    expect(shown.textContent).toBe("18%");
    expect(shown.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".sr-only")?.textContent).toBe("Up 18%");
  });

  it("shows an absolute delta as a bare number", () => {
    const { container } = render(<ChangeBadge change={{ direction: "down", delta: 5 }} />);
    expect(container.querySelector(".t-label-xs-caps")?.textContent).toBe("5");
    expect(container.querySelector(".sr-only")?.textContent).toBe("Down 5");
  });
});
