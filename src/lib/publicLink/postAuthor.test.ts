// Who the public page's post preview says posted it.

import { describe, expect, it } from "vitest";
import type { TemplateField } from "@/lib/types";
import { authorFields, postAuthor } from "./postAuthor";

const field = (fieldKey: string, over: Partial<TemplateField> = {}): TemplateField => ({
  id: fieldKey,
  label: fieldKey,
  fieldKey,
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 40,
  ...over,
});

describe("authorFields", () => {
  it("finds the name, title and headshot by their labels", () => {
    const fields = [
      field("headline", { label: "Headline" }),
      field("n", { label: "Name" }),
      field("t", { label: "Title and company" }),
      field("h", { type: "image", label: "Headshot" }),
    ];
    const found = authorFields(fields);
    expect(found.name?.fieldKey).toBe("n");
    expect(found.title?.fieldKey).toBe("t");
    expect(found.photo?.fieldKey).toBe("h");
  });

  it("takes no company, event or session name for the person's", () => {
    const found = authorFields([
      field("company_name", { label: "Company name" }),
      field("event_name", { label: "Event name" }),
      field("session_title", { label: "Session title" }),
      field("bg", { type: "image", label: "Background" }),
    ]);
    expect(found.name).toBeNull();
    expect(found.title).toBeNull();
    expect(found.photo).toBeNull();
  });

  it("takes no photo of an event, product or logo for the person's face", () => {
    const found = authorFields([
      field("event_photo", { type: "image", label: "Event photo" }),
      field("product_picture", { type: "image", label: "Product picture" }),
      field("logo_photo", { type: "image", label: "Logo photo" }),
      field("your_photo", { type: "image", label: "Your photo" }),
    ]);
    expect(found.photo?.fieldKey).toBe("your_photo");
  });

  it("skips fixed elements", () => {
    expect(authorFields([field("name", { label: "Name", static: true })]).name).toBeNull();
  });
});

describe("postAuthor", () => {
  const fields = [
    field("name", { label: "Speaker name" }),
    field("role", { label: "Role", placeholder: "Title, Company" }),
  ];

  it("reads the visitor's entries, trimmed", () => {
    expect(postAuthor(fields, { name: " Ada ", role: "Engineer" })).toMatchObject({
      name: "Ada",
      title: "Engineer",
      photo: null,
    });
  });

  it("leaves what is empty to the preview's placeholders", () => {
    expect(postAuthor(fields, { name: "  " })).toEqual({
      name: null,
      title: null,
      titlePlaceholder: "Title, Company",
      photo: null,
    });
    expect(postAuthor([], {}).titlePlaceholder).toBeNull();
  });
});

describe("postAuthor on a joined line", () => {
  const credit = field("credit", {
    label: "Credit",
    entries: [
      { key: "job_title", label: "Title", placeholder: "Founder" },
      { key: "organization", label: "Organization", placeholder: "Acme" },
    ],
  });

  it("finds the line by its entries' names and reads it whole", () => {
    expect(authorFields([credit]).title).toBe(credit);
    expect(postAuthor([credit], { job_title: "CEO", organization: "Acme" })).toMatchObject({
      title: "CEO, Acme",
      titlePlaceholder: "Founder, Acme",
    });
    expect(postAuthor([credit], { organization: "Acme" }).title).toBe("Acme");
  });
});
