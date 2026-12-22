import { describe, expect, it } from "vitest";
import { editedAgo, sizeName, templateMetaLine } from "./builderMeta";

// Local time, mid-afternoon, so "the same day" has hours on both sides.
const NOW = new Date(2026, 10, 16, 15, 0, 0);
const at = (days: number, hours = 15, minutes = 0) =>
  new Date(2026, 10, 16 - days, hours, minutes, 0).toISOString();

describe("editedAgo", () => {
  it("counts minutes, then hours within the day", () => {
    expect(editedAgo(at(0, 14, 59), NOW)).toBe("1 minute ago");
    expect(editedAgo(new Date(NOW.getTime() - 20_000).toISOString(), NOW)).toBe("just now");
    expect(editedAgo(at(0, 14, 15), NOW)).toBe("45 minutes ago");
    expect(editedAgo(at(0, 1), NOW)).toBe("14 hours ago");
  });

  it("names the day before as yesterday, then days, then the date", () => {
    expect(editedAgo(at(1, 23), NOW)).toBe("yesterday");
    expect(editedAgo(at(3), NOW)).toBe("3 days ago");
    expect(editedAgo(at(40), NOW)).toBe(
      new Date(at(40)).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    );
  });
});

describe("sizeName", () => {
  it("names each band, near-square included", () => {
    expect(sizeName(1080, 1080)).toBe("Square");
    expect(sizeName(1440, 1436)).toBe("Square");
    expect(sizeName(1080, 1350)).toBe("Portrait");
    expect(sizeName(1000, 1500)).toBe("Portrait");
    expect(sizeName(1080, 1920)).toBe("Story");
    expect(sizeName(600, 1000)).toBe("Story");
    expect(sizeName(1200, 627)).toBe("Landscape");
  });
});

describe("templateMetaLine", () => {
  it("joins the category and the size, and drops an empty category", () => {
    expect(templateMetaLine({ category: "Hiring", canvasWidth: 1080, canvasHeight: 1350 })).toBe(
      "Hiring · Portrait",
    );
    expect(templateMetaLine({ category: " ", canvasWidth: 1080, canvasHeight: 1920 })).toBe(
      "Story",
    );
  });
});
