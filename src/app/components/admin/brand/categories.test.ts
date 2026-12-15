import { describe, expect, it } from "vitest";
import { categoryCount } from "./categories";
import type { BrandDraft } from "./kitPlumbing";
import type { BrandAsset } from "@/lib/types";

const draft = (colors: number, styles: number) =>
  ({
    colors: Array.from({ length: colors }, () => ({})),
    typeStyles: Array.from({ length: styles }, () => ({})),
  }) as unknown as BrandDraft["draft"];

describe("categoryCount", () => {
  it("is null for an empty section, so the tile shows Not set up", () => {
    expect(categoryCount("colors", draft(0, 0), [])).toBeNull();
    expect(categoryCount("logos", draft(0, 0), [])).toBeNull();
    expect(categoryCount("type-styles", draft(0, 0), [])).toBeNull();
  });

  it("counts in sentence case, one and many", () => {
    expect(categoryCount("colors", draft(1, 0), [])).toBe("1 color");
    expect(categoryCount("type-styles", draft(0, 3), [])).toBe("3 styles");
    const logos = [{ kind: "logo" }, { kind: "logo" }] as unknown as BrandAsset[];
    expect(categoryCount("logos", draft(0, 0), logos)).toBe("2 logos");
  });

  it("names Import's sources instead of a count", () => {
    expect(categoryCount("import", draft(0, 0), [])).toBe("Figma or tokens.json");
  });
});
