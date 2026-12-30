import { describe, expect, it } from "vitest";
import { withEntryFields } from "../templates/entryFields";
import type { TemplateField } from "../types";
import { fieldSpans } from "./fieldSpans";

const field = (key: string, over: Partial<TemplateField> = {}): TemplateField => ({
  id: key,
  label: key,
  fieldKey: key,
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 40,
  ...over,
});
/** The spans of a form, as TemplateFill builds it from the fields that
 * paint. */
const spans = (fields: TemplateField[]) => fieldSpans(withEntryFields(fields), fields);
const photo = (key: string) => field(key, { type: "image" });
const paragraph = (key: string) => field(key, { type: "multiline" });

describe("fieldSpans", () => {
  it("lays out the speaker form: the photo and the name, then job title beside company", () => {
    expect(spans([photo("headshot"), field("name"), field("job"), field("company")])).toEqual([
      "full",
      "full",
      "half",
      "half",
    ]);
  });

  it("pairs neighbouring short answers, dropdowns included", () => {
    expect(spans([field("date"), field("time")])).toEqual(["half", "half"]);
    expect(spans([field("name"), field("city", { type: "select" })])).toEqual(["half", "half"]);
    expect(spans([field("a"), field("b"), field("c"), field("d"), field("e")])).toEqual([
      "full",
      "half",
      "half",
      "half",
      "half",
    ]);
  });

  it("pairs neighbouring photos, and never a photo with text", () => {
    expect(spans([photo("yours"), photo("partner")])).toEqual(["half", "half"]);
    expect(spans([photo("headshot"), field("name")])).toEqual(["full", "full"]);
  });

  it("keeps a paragraph on a row of its own, which also parts its neighbours", () => {
    expect(spans([field("eyebrow"), paragraph("headline"), field("cta")])).toEqual([
      "full",
      "full",
      "full",
    ]);
  });

  it("keeps a joined line's entries together", () => {
    const line = field("credit", {
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    });
    // The name would pair with Title if the entries were loose fields.
    expect(spans([field("name"), line])).toEqual(["full", "half", "half"]);
    expect(spans([line, field("city")])).toEqual(["half", "half", "full"]);
  });

  it("answers for every field, and an empty form", () => {
    expect(spans([])).toEqual([]);
    // Every half has a partner on its row, whatever the mix.
    const kinds = [field, photo, paragraph];
    for (let n = 0; n < 3 ** 6; n += 1) {
      const form = Array.from({ length: 6 }, (_, i) => kinds[Math.floor(n / 3 ** i) % 3](`f${i}`));
      const out = spans(form);
      expect(out).toHaveLength(6);
      for (let i = 0; i < out.length; i += 1) {
        if (out[i] === "full") continue;
        expect(out[i + 1]).toBe("half");
        expect(form[i].type).toBe(form[i + 1].type);
        i += 1;
      }
    }
  });
});
