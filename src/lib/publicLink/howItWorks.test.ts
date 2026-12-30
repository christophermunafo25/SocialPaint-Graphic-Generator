import { describe, expect, it } from "vitest";
import { howItWorks } from "./howItWorks";

const titles = (hasFields: boolean) => howItWorks({ hasFields }).map((s) => s.title);

describe("howItWorks", () => {
  it("lists CJ's three steps, in the order the page runs (D52)", () => {
    expect(titles(true)).toEqual(["Fill in details", "Download your graphic", "Post to socials"]);
  });

  it("asks nobody to fill in a link that has nothing to fill", () => {
    expect(titles(false)).toEqual(["Download your graphic", "Post to socials"]);
  });

  it("says the same for any graphic: nothing about who, what or which network (D50)", () => {
    const words = howItWorks({ hasFields: true })
      .flatMap((s) => [s.title, s.detail])
      .join(" ");
    expect(words).not.toMatch(
      /speaker|speaking|attend|event|guest|your (details|name|headshot|role)|linkedin|instagram|reshare|\btag\b|@/i,
    );
  });
});
