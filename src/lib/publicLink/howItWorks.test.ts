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
  it("lists six steps for a photo, text and a caption on a workspace's link", () => {
    const steps = howItWorks({
      fields: [field("Speaker headshot", "image"), field("Full name"), field("Company")],
      workspaceName: "Louisville AI Week",
      hasCaption: true,
    });
    expect(ids(steps)).toEqual(["photo", "details", "download", "post", "tag", "attach"]);
    // The photo step says what the field's own prompt says.
    expect(steps[0].title).toBe("Add a speaker headshot");
    expect(steps[3].detail).toBe("LinkedIn opens and your caption is copied.");
    expect(steps[4]).toEqual({
      id: "tag",
      title: "Tag Louisville AI Week",
      detail: "Type @Louisville AI Week in your post so they can reshare it.",
    });
  });

  it("asks for images together when there are several", () => {
    const [photo] = howItWorks({
      fields: [field("Your logo", "image"), field("Partner logo", "image"), field("Headline")],
      workspaceName: null,
      hasCaption: true,
    });
    expect(photo.title).toBe("Add your images");
  });

  it("leaves out what the link doesn't ask for", () => {
    const textOnly = howItWorks({
      fields: [field("Headline")],
      workspaceName: "Acme Studios",
      hasCaption: true,
    });
    expect(ids(textOnly)).toEqual(["details", "download", "post", "tag", "attach"]);
    const photoOnly = howItWorks({
      fields: [field("Photo", "image")],
      workspaceName: "Acme Studios",
      hasCaption: true,
    });
    expect(ids(photoOnly)).toEqual(["photo", "download", "post", "tag", "attach"]);
    // A link that doesn't say whose it is has nobody to tag.
    for (const workspaceName of [null, "  "]) {
      expect(ids(howItWorks({ fields: [], workspaceName, hasCaption: true }))).toEqual([
        "download",
        "post",
        "attach",
      ]);
    }
  });

  it("claims no copied caption for a template without one", () => {
    const steps = howItWorks({
      fields: [field("Headline")],
      workspaceName: null,
      hasCaption: false,
    });
    expect(steps.find((s) => s.id === "post")?.detail).toBe("LinkedIn opens in a new tab.");
    expect(steps.some((s) => /caption/i.test(s.title + s.detail))).toBe(false);
  });
});
