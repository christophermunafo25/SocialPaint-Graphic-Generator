import { describe, expect, it, vi } from "vitest";
import type { TemplateField } from "../../types";
import {
  COMPANY_COLUMNS,
  fieldToRow,
  toCompany,
  toTemplate,
  toTemplateField,
  type CompanyRow,
  type TemplateFieldRow,
  type TemplateRow,
} from "./rows";

vi.mock("../../config/supabaseEnv", () => ({ supabaseUrl: "https://qa.supabase.co" }));

/** Field → row → field must be identity for everything the row can carry —
 * the column-by-column mappers are the one place a new property can silently
 * fall out of persistence. */
const roundTrip = (f: TemplateField): TemplateField =>
  toTemplateField({ id: f.id, ...fieldToRow("t1", f, 0) } as TemplateFieldRow);

describe("template field row mapping", () => {
  const shape: TemplateField = {
    id: "f1",
    label: "Card",
    fieldKey: "card",
    type: "shape",
    shape: "rect",
    x: 10,
    y: 20,
    width: 300,
    height: 200,
    colorHex: "#082E17",
    cornerRadius: { tl: 12, tr: 12, br: 12, bl: 12 },
    static: true,
    required: false,
  };

  it("round-trips stroke properties", () => {
    const stroked = { ...shape, strokeColor: "#9CFF4A", strokeWidthPx: 3 };
    expect(roundTrip(stroked)).toMatchObject({ strokeColor: "#9CFF4A", strokeWidthPx: 3 });
  });

  it("keeps absent stroke properties absent", () => {
    const back = roundTrip(shape);
    expect(back.strokeColor).toBeUndefined();
    expect(back.strokeWidthPx).toBeUndefined();
  });

  it("round-trips effects and stroke alignment (migration 0048)", () => {
    const deep: TemplateField = {
      ...shape,
      strokeColor: "#FFFFFF",
      strokeWidthPx: 5,
      strokeAlign: "outside",
      effects: [
        { type: "dropShadow", x: 8, y: 8, blur: 32, color: "#0000001A" },
        { type: "noise", color: "#FFFFFF1A", size: 0.5, density: 1, seed: 7 },
      ],
    };
    expect(roundTrip(deep)).toMatchObject({ strokeAlign: "outside", effects: deep.effects });
  });

  it("names no 0048 column for a field without effects, so saves work before it exists", () => {
    const row = fieldToRow("t1", shape, 0);
    expect("effects" in row).toBe(false);
    expect("stroke_align" in row).toBe(false);
    const back = roundTrip(shape);
    expect(back.effects).toBeUndefined();
    expect(back.strokeAlign).toBeUndefined();
  });

  it("round-trips an icon's vector (migration 0049)", () => {
    const icon: TemplateField = {
      ...shape,
      type: "icon",
      shape: undefined,
      colorHex: "#0B0B0C",
      vector: {
        viewBox: [0, 0, 24, 24],
        paths: [{ d: "M5 12h14", paint: "stroke" }],
        stroke: { width: 2, cap: "round", join: "round" },
        source: { set: "lucide", name: "minus" },
      },
    };
    expect(roundTrip(icon)).toMatchObject({ type: "icon", vector: icon.vector });
    expect("vector" in fieldToRow("t1", shape, 0)).toBe(false);
  });

  it("round-trips an image's rect (migration 0050)", () => {
    const photo: TemplateField = {
      ...shape,
      type: "image",
      shape: undefined,
      imageRect: { x: -0.057, y: -0.02, width: 1.494, height: 1.042 },
    };
    expect(roundTrip(photo)).toMatchObject({ imageRect: photo.imageRect });
    expect("image_rect" in fieldToRow("t1", shape, 0)).toBe(false);
  });

  it("round-trips blend mode and constraints (migration 0054)", () => {
    const blended: TemplateField = {
      ...shape,
      blendMode: "multiply",
      constraints: { horizontal: "leftRight", vertical: "bottom" },
    };
    expect(roundTrip(blended)).toMatchObject({
      blendMode: "multiply",
      constraints: { horizontal: "leftRight", vertical: "bottom" },
    });
    const row = fieldToRow("t1", shape, 0);
    expect("blend_mode" in row).toBe(false);
    expect("constraints" in row).toBe(false);
  });

  it("round-trips a joined line's entries and joiner (migration 0055)", () => {
    const joined: TemplateField = {
      ...shape,
      type: "text",
      shape: undefined,
      entries: [
        { key: "title", label: "Title", placeholder: "Your title" },
        { key: "organization", label: "Organization", optional: true },
      ],
      joiner: " | ",
    };
    expect(roundTrip(joined)).toMatchObject({ entries: joined.entries, joiner: " | " });
    const row = fieldToRow("t1", shape, 0);
    expect("entries" in row).toBe(false);
    expect("joiner" in row).toBe(false);
  });

  it("round-trips plate properties on text fields", () => {
    const plated: TemplateField = {
      ...shape,
      type: "text",
      shape: undefined,
      plateColor: "#082E17",
      platePaddingX: 24,
      platePaddingY: 12,
    };
    expect(roundTrip(plated)).toMatchObject({
      plateColor: "#082E17",
      platePaddingX: 24,
      platePaddingY: 12,
    });
    const bare = roundTrip(shape);
    expect(bare.plateColor).toBeUndefined();
    expect(bare.platePaddingX).toBeUndefined();
    expect(bare.platePaddingY).toBeUndefined();
  });

  it("round-trips the image mask source", () => {
    const masked: TemplateField = {
      ...shape,
      type: "image",
      shape: undefined,
      maskUrl: "template-backgrounds/c1/masks/1.png",
    };
    expect(roundTrip(masked).maskUrl).toBe("template-backgrounds/c1/masks/1.png");
    expect(roundTrip(shape).maskUrl).toBeUndefined();
  });

  it("round-trips the optional flag, writing null (never false) when off", () => {
    const text: TemplateField = { ...shape, type: "text", shape: undefined, static: undefined };
    expect(roundTrip({ ...text, optional: true }).optional).toBe(true);
    expect(roundTrip(text).optional).toBeUndefined();
    expect(fieldToRow("t1", text, 0).is_optional).toBeNull();
    expect(fieldToRow("t1", { ...text, optional: false }, 0).is_optional).toBeNull();
    expect(fieldToRow("t1", { ...text, optional: true }, 0).is_optional).toBe(true);
  });

  it("round-trips the relative shrink floor, coercing Postgres' string numeric", () => {
    const text: TemplateField = { ...shape, type: "text", shape: undefined, minFontScale: 0.75 };
    expect(roundTrip(text).minFontScale).toBe(0.75);
    expect(roundTrip(shape).minFontScale).toBeUndefined();
    const row = { id: "f1", ...fieldToRow("t1", text, 0) } as TemplateFieldRow;
    (row as unknown as Record<string, unknown>).min_font_scale = "0.60";
    expect(toTemplateField(row).minFontScale).toBe(0.6);
  });

  it("coerces numeric columns Postgres returns as strings", () => {
    const row = { id: "f1", ...fieldToRow("t1", shape, 0) } as TemplateFieldRow;
    // Postgres `numeric` arrives as a string through the JS client.
    (row as unknown as Record<string, unknown>).stroke_width_px = "2.5";
    (row as unknown as Record<string, unknown>).stroke_color = "#111111";
    (row as unknown as Record<string, unknown>).plate_padding_x = "24";
    (row as unknown as Record<string, unknown>).plate_padding_y = "12.5";
    const back = toTemplateField(row);
    expect(back.strokeWidthPx).toBe(2.5);
    expect(typeof back.strokeWidthPx).toBe("number");
    expect(back.platePaddingX).toBe(24);
    expect(back.platePaddingY).toBe(12.5);
  });
});

describe("template row mapping (migration 0048)", () => {
  const row: TemplateRow = {
    id: "t1",
    company_id: "c1",
    name: "Panel",
    description: "",
    category: "",
    tags: [],
    status: "published",
    canvas_width: 688,
    canvas_height: 1021,
    background_storage_path: null,
    background_color: null,
    background_gradient: null,
    layout_groups: null,
    caption_template: "",
    autobuild_meta: null,
    created_at: "",
    updated_at: "",
  };

  it("reads canvas effects when the column has them", () => {
    const grain = [{ type: "noise" as const, color: "#FFFFFF1A", size: 0.5, density: 1 }];
    expect(toTemplate({ ...row, canvas_effects: grain }).canvasEffects).toEqual(grain);
  });

  it("adds no canvasEffects key for a null or missing column", () => {
    expect("canvasEffects" in toTemplate(row)).toBe(false);
    expect("canvasEffects" in toTemplate({ ...row, canvas_effects: null })).toBe(false);
  });

  it("reads a size family id, and adds no familyId key without one", () => {
    expect(toTemplate({ ...row, family_id: "fam" }).familyId).toBe("fam");
    expect("familyId" in toTemplate(row)).toBe(false);
    expect("familyId" in toTemplate({ ...row, family_id: null })).toBe(false);
  });
});

describe("company row mapping (migration 0057)", () => {
  const row: CompanyRow = {
    id: "c1",
    name: "Acme",
    slug: "acme",
    created_at: "",
    timezone: "UTC",
    link_default_allow_uploads: true,
    link_default_expiry_days: null,
    link_default_use_cap: null,
    website: null,
  };

  it("reads whether connected apps are allowed, and off when the column is missing", () => {
    expect(toCompany({ ...row, connected_apps_enabled: true }).connectedAppsEnabled).toBe(true);
    expect(toCompany({ ...row, connected_apps_enabled: false }).connectedAppsEnabled).toBe(false);
    expect(toCompany({ ...row, connected_apps_enabled: null }).connectedAppsEnabled).toBe(false);
    expect(toCompany(row).connectedAppsEnabled).toBe(false);
  });

  it("is a column every company read asks for", () => {
    expect(COMPANY_COLUMNS.split(", ")).toContain("connected_apps_enabled");
    expect(COMPANY_COLUMNS.split(", ")).toContain("connector_code");
  });

  it("reads the company's own connector address (0058)", () => {
    const code = "0123456789abcdef0123456789abcdef";
    expect(toCompany({ ...row, connector_code: code }).connectorAddress).toBe(
      `https://qa.supabase.co/functions/v1/mcp/${code}`,
    );
    expect(toCompany(row).connectorAddress).toBeUndefined();
  });
});
