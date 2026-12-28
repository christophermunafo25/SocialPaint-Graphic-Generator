import { describe, expect, it } from "vitest";
import { type BrandRows, describeBrand, describeTemplates } from "./connectorBrand.ts";

const ROWS: BrandRows = {
  company: { id: "c1", name: "Acme Studios", website: null },
  kit: {
    colors: [{ key: "k1", name: "Accent", hex: "#C9A227", role: "accent" }],
    type_styles: [
      {
        name: "Heading",
        font: { family: "Montserrat" },
        weight: 700,
        uppercase: true,
        colorKey: "k1",
      },
    ],
    guidelines: ["", "Never crop the logo."],
    primary_logo_asset_id: "a1",
    primary_logo_dark_asset_id: null,
    primary_logo_light_asset_id: null,
  },
  assets: [
    { id: "a1", kind: "logo", name: "Wordmark" },
    { id: "a2", kind: "font", name: "Montserrat" },
  ],
};

describe("describeBrand", () => {
  it("names colors, styles and logos the way the company does", () => {
    expect(describeBrand(ROWS)).toEqual({
      company: "Acme Studios",
      colors: [{ name: "Accent", hex: "#C9A227", role: "accent" }],
      typeStyles: [
        { name: "Heading", font: "Montserrat", weight: 700, uppercase: true, color: "Accent" },
      ],
      rules: ["Never crop the logo."],
      logos: [{ name: "Wordmark", use: "main logo" }],
      missing: ["photos"],
    });
  });

  it("says what is missing when the company has no brand kit yet", () => {
    expect(describeBrand({ ...ROWS, kit: null, assets: [] })).toEqual({
      company: "Acme Studios",
      missing: ["colors", "type styles", "a logo", "photos", "written rules"],
    });
  });
});

describe("describeTemplates", () => {
  const field = (label: string, sort_order: number, is_static: boolean | null = null) => ({
    template_id: "t1",
    label,
    type: "text",
    is_static,
    sort_order,
  });
  const template = {
    id: "t1",
    name: "Event promo",
    category: "Events",
    canvas_width: 1080,
    canvas_height: 1920,
    autobuild_meta: { source: "starter" },
  };

  it("lists what a person fills in, in form order, and marks our starters", () => {
    const [t] = describeTemplates({
      templates: [template],
      fields: [field("Date", 2), field("Backdrop", 0, true), field("Headline", 1)],
      appUrl: "https://app.test",
    });
    expect(t).toEqual({
      id: "t1",
      name: "Event promo",
      category: "Events",
      size: "1080x1920",
      madeBy: "SocialPaint starter",
      fill: ["Headline", "Date"],
      link: "https://app.test/templates/t1",
    });
  });

  it("leaves the link out when the app's address isn't set", () => {
    const [t] = describeTemplates({
      templates: [{ ...template, autobuild_meta: null }],
      fields: [],
      appUrl: "",
    });
    expect(t).not.toHaveProperty("link");
    expect(t.madeBy).toBe("this company");
  });
});
