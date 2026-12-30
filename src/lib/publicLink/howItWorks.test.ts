import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import { howItWorks } from "./howItWorks";

const field = (label: string, type: TemplateField["type"] = "text"): TemplateField => ({
  id: label,
  label,
  fieldKey: label.toLowerCase(),
  type,
  x: 0,
  y: 0,
  width: 100,
  height: 40,
});
const ids = (steps: ReturnType<typeof howItWorks>) => steps.map((s) => s.id);

describe("howItWorks", () => {
  it("lists five steps for a photo, text and a caption", () => {
    const steps = howItWorks({
      fields: [field("Speaker headshot", "image"), field("Full name"), field("Company")],
      hasCaption: true,
    });
    expect(ids(steps)).toEqual(["photo", "details", "download", "caption", "share"]);
    // The photo step says what the field's own prompt says.
    expect(steps[0].title).toBe("Add a speaker headshot");
  });

  it("asks for images together when there are several", () => {
    const [photo] = howItWorks({
      fields: [field("Your logo", "image"), field("Partner logo", "image"), field("Headline")],
      hasCaption: true,
    });
    expect(photo.title).toBe("Add your images");
  });

  it("leaves out what the link doesn't ask for", () => {
    const textOnly = howItWorks({ fields: [field("Headline")], hasCaption: true });
    expect(ids(textOnly)).toEqual(["details", "download", "caption", "share"]);
    const photoOnly = howItWorks({ fields: [field("Photo", "image")], hasCaption: true });
    expect(ids(photoOnly)).toEqual(["photo", "download", "caption", "share"]);
    expect(ids(howItWorks({ fields: [], hasCaption: true }))).toEqual([
      "download",
      "caption",
      "share",
    ]);
  });

  it("never mentions a caption for a template without one", () => {
    const steps = howItWorks({ fields: [field("Headline")], hasCaption: false });
    expect(ids(steps)).toEqual(["details", "download", "share"]);
    expect(steps.some((s) => /caption/i.test(s.title + s.detail))).toBe(false);
  });

  it("says the same for any graphic: nothing about who, what or which network (D50)", () => {
    // One photo takes its field's own name, so two photos leave only the
    // product's words.
    for (const hasCaption of [true, false]) {
      const words = howItWorks({
        fields: [field("Logo", "image"), field("Photo", "image"), field("Headline")],
        hasCaption,
      })
        .flatMap((s) => [s.title, s.detail])
        .join(" ");
      expect(words).not.toMatch(
        /speaker|speaking|attend|event|guest|your (details|name|headshot|role)|linkedin|instagram|reshare|\btag\b|@/i,
      );
    }
  });
});
