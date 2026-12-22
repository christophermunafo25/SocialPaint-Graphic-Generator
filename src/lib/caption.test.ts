import { describe, expect, it } from "vitest";
import { captionRuns, keyTaken, mergeCaption } from "./caption";
import type { TemplateField, TemplateSchema } from "./types";

const field = (fieldKey: string, extra: Partial<TemplateField> = {}): TemplateField => ({
  id: fieldKey,
  label: fieldKey,
  fieldKey,
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 40,
  ...extra,
});

const schema = (captionTemplate: string, fields: TemplateField[]): TemplateSchema =>
  ({ captionTemplate, fields }) as unknown as TemplateSchema;

describe("mergeCaption", () => {
  const fields = [field("role"), field("city", { optional: true })];

  describe("a joined line", () => {
    const speaker = field("speaker", {
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization", optional: true },
      ],
    });
    const joined = [speaker];

    it("reads the whole line under its own tag", () => {
      expect(
        mergeCaption(schema("Meet our {speaker}.", joined), {
          title: "CEO",
          organization: "Acme",
        }),
      ).toBe("Meet our CEO, Acme.");
      expect(mergeCaption(schema("Meet our {speaker}.", joined), { title: "CEO" })).toBe(
        "Meet our CEO.",
      );
    });

    it("gives each entry a tag of its own", () => {
      expect(
        mergeCaption(schema("{title} at {organization}", joined), {
          title: " CEO ",
          organization: "Acme",
        }),
      ).toBe("CEO at Acme");
    });

    it("blanks a required entry and leaves an empty optional one out", () => {
      expect(mergeCaption(schema("{title} at {organization}", joined), {})).toBe("____ at");
    });

    it("sets an entry's words apart in the caption runs", () => {
      expect(
        captionRuns(schema("{title} of {organization}", joined), {
          title: "CEO",
          organization: "Acme",
        }),
      ).toEqual([
        { text: "CEO", fromField: true },
        { text: " of ", fromField: false },
        { text: "Acme", fromField: true },
      ]);
    });
  });

  it("fills tags from values", () => {
    expect(
      mergeCaption(schema("Hiring a {role} in {city}.", fields), { role: "Chef", city: "Austin" }),
    ).toBe("Hiring a Chef in Austin.");
  });

  it("keeps the readable blank for an empty required field", () => {
    expect(mergeCaption(schema("Hiring a {role}.", fields), {})).toBe("Hiring a ____.");
  });

  it("leaves an empty optional field out and tidies the doubled space", () => {
    expect(mergeCaption(schema("Now hiring {city} today", fields), {})).toBe("Now hiring today");
    expect(mergeCaption(schema("Now hiring\n{city}\nApply", fields), {})).toBe(
      "Now hiring\n\nApply",
    );
    expect(mergeCaption(schema("Hiring {city}", fields), {})).toBe("Hiring");
  });

  it("does not touch spacing the admin wrote when nothing was left out", () => {
    expect(mergeCaption(schema("A  {role}  line", fields), { role: "Chef" })).toBe("A  Chef  line");
  });
});

describe("captionRuns", () => {
  const fields = [field("role"), field("city", { optional: true })];

  it("marks the words that came from a field and joins to the merged caption", () => {
    const template = schema("Hiring a {role} in {city}.", fields);
    const values = { role: "Chef", city: "Austin" };
    expect(captionRuns(template, values)).toEqual([
      { text: "Hiring a ", fromField: false },
      { text: "Chef", fromField: true },
      { text: " in ", fromField: false },
      { text: "Austin", fromField: true },
      { text: ".", fromField: false },
    ]);
    expect(
      captionRuns(template, values)
        .map((r) => r.text)
        .join(""),
    ).toBe(mergeCaption(template, values));
  });

  it("keeps an empty required field's blank as the template's own words", () => {
    expect(captionRuns(schema("Hiring a {role}.", fields), {})).toEqual([
      { text: "Hiring a ", fromField: false },
      { text: "____", fromField: false },
      { text: ".", fromField: false },
    ]);
  });

  it("falls back to one run where tidying an empty optional field moved the spaces", () => {
    expect(captionRuns(schema("Now hiring {city} today", fields), {})).toEqual([
      { text: "Now hiring today", fromField: false },
    ]);
  });
});

describe("keyTaken", () => {
  it("counts a joined line's entry keys as taken", () => {
    const role = {
      id: "f-role",
      label: "Role",
      fieldKey: "role",
      type: "text",
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    } satisfies TemplateField;
    expect(keyTaken([role], "role")).toBe(true);
    expect(keyTaken([role], "organization")).toBe(true);
    expect(keyTaken([role], "name")).toBe(false);
  });
});
