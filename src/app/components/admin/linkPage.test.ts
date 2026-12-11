// A link page's helpers: what a save sends, and which variation the
// visitor's page shows.

import { describe, expect, it } from "vitest";
import type { TemplateSchema } from "@/lib/types";
import { pageChanges, servedTemplate } from "./linkPage";

describe("pageChanges", () => {
  const page = { heading: "Hi" };

  it("finds nothing when the save changes nothing", () => {
    expect(pageChanges(page, { ...page })).toEqual({});
    expect(pageChanges({ heading: null }, { heading: null })).toEqual({});
  });

  it("names the heading when it moved", () => {
    expect(pageChanges(page, { heading: "Hello" })).toEqual({ heading: "Hello" });
    expect(pageChanges(page, { heading: null })).toEqual({ heading: null });
  });
});

describe("servedTemplate", () => {
  const template = {
    id: "tpl-1",
    variants: [
      { id: "light", name: "Light", isDefault: true },
      { id: "dark", name: "Dark" },
    ],
  } as unknown as TemplateSchema;

  it("keeps every variation on a link pinned to none", () => {
    expect(servedTemplate(template, null)).toBe(template);
    expect(servedTemplate(template, undefined)).toBe(template);
  });

  it("serves only the pinned variation, as the link's page does", () => {
    expect(servedTemplate(template, "dark").variants?.map((v) => v.id)).toEqual(["dark"]);
  });

  it("falls back to the default when the pinned variation is gone", () => {
    expect(servedTemplate(template, "deleted").variants?.map((v) => v.id)).toEqual(["light"]);
  });

  it("leaves a template without variations as it is", () => {
    const plain = { id: "tpl-2" } as unknown as TemplateSchema;
    expect(servedTemplate(plain, "dark")).toBe(plain);
  });
});
