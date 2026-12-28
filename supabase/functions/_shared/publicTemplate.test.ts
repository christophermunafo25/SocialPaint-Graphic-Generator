import { describe, expect, it } from "vitest";
import {
  SURROGATE_TEMPLATE_ID,
  buildPublicPayload,
  findUnsignedRefs,
  payloadAssetRefs,
  pickLinkLogo,
  pickWorkspaceLogo,
  signValue,
  type Row,
} from "./publicTemplate.ts";
import { refKey, type StorageRef } from "./publicLink.ts";

/** The template's company. Storage paths start with the company id (0006,
 * 0025), so every object the fixture paints sits in this folder. */
const CO = "c0000000-0000-4000-8000-000000000001";
/** Another tenant, whose objects a template must never get signed. */
const OTHER = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

/** A templates row as Postgres hands it over, including every column that
 * must NOT reach a public visitor. */
const TEMPLATE: Row = {
  id: "8f1c0f5e-1111-4444-8888-aaaaaaaaaaaa",
  company_id: CO,
  name: "Speaker announcement",
  description: "Square graphic for the confirmation email",
  category: "events",
  tags: ["conference", "internal-only"],
  status: "published",
  canvas_width: 1440,
  canvas_height: 1440,
  background_storage_path: `template-backgrounds/${CO}/bg.png`,
  background_color: null,
  background_gradient: null,
  layout_groups: null,
  caption_template: "{name} is speaking!",
  autobuild_meta: {
    model: "internal-model-name",
    sourceKind: "figma",
    rationale: [{ fieldKey: "name", why: "How this customer works" }],
  },
  created_at: "2026-01-02T03:04:05Z",
  updated_at: "2026-02-02T03:04:05Z",
};

const FIELDS: Row[] = [
  {
    id: "aaaaaaaa-1111-4444-8888-aaaaaaaaaaaa",
    sort_order: 0,
    field_key: "name",
    label: "Your name",
    type: "text",
    type_style_key: "heading",
    font_family: null,
    static_value: null,
    required: true,
    max_length: 40,
    is_optional: true,
    min_font_scale: "0.75",
  },
  {
    id: "bbbbbbbb-2222-4444-8888-bbbbbbbbbbbb",
    sort_order: 1,
    field_key: "logo",
    label: "Logo",
    type: "image",
    type_style_key: null,
    font_family: null,
    is_static: true,
    static_value: `brand-assets/${CO}/logo.png`,
    required: false,
  },
  {
    id: "cccccccc-3333-4444-8888-cccccccccccc",
    sort_order: 2,
    field_key: "headshot",
    label: "Your photo",
    type: "image",
    type_style_key: null,
    font_family: "Archivo",
    static_value: null,
    required: true,
  },
];

const BRAND_KIT: Row = {
  colors: [
    { key: "ink", name: "Ink", hex: "#101010" },
    { key: "unused", name: "Confidential Accent", hex: "#ABCDEF" },
  ],
  type_styles: [
    { key: "heading", font: { source: "custom", family: "Cooper Display" }, colorKey: "ink" },
    { key: "never-bound", font: { source: "google", family: "Oswald" }, colorKey: "unused" },
  ],
  guidelines: ["Never place the logo on a photograph."],
  heading_font: { source: "custom", family: "Cooper Display" },
  body_font: { source: "google", family: "Inter" },
  primary_logo_asset_id: "dddddddd-4444-4444-8888-dddddddddddd",
};

const FONT_ASSETS: Row[] = [
  {
    name: "Cooper-Bold.woff2",
    storage_path: `brand-assets/${CO}/fonts/cooper.woff2`,
    metadata: { family: "Cooper Display", weight: 700, format: "woff2" },
  },
  {
    name: "Unrelated-Regular.woff2",
    storage_path: `brand-assets/${CO}/fonts/unrelated.woff2`,
    metadata: { family: "Unrelated Sans" },
  },
];

const SIGNED = new Map([
  [
    `template-backgrounds/${CO}/bg.png`,
    `https://x.supabase.co/storage/v1/object/sign/template-backgrounds/${CO}/bg.png?token=A`,
  ],
  [
    `brand-assets/${CO}/logo.png`,
    `https://x.supabase.co/storage/v1/object/sign/brand-assets/${CO}/logo.png?token=B`,
  ],
  [
    `brand-assets/${CO}/fonts/cooper.woff2`,
    `https://x.supabase.co/storage/v1/object/sign/brand-assets/${CO}/fonts/cooper.woff2?token=C`,
  ],
]);

const build = (over: Partial<Parameters<typeof buildPublicPayload>[0]> = {}) =>
  buildPublicPayload({
    template: TEMPLATE,
    fields: FIELDS,
    brandKit: BRAND_KIT,
    fontAssets: FONT_ASSETS,
    signed: SIGNED,
    allowUploads: true,
    assetTtlSeconds: 300,
    ...over,
  });

describe("payloadAssetRefs", () => {
  it("names the background, static images, and only the fonts in use", () => {
    const { own: refs, foreign } = payloadAssetRefs({
      template: TEMPLATE,
      fields: FIELDS,
      brandKit: BRAND_KIT,
      fontAssets: FONT_ASSETS,
      companyId: CO,
    });
    expect(foreign).toEqual([]);
    expect(refs.map((r) => `${r.bucket}/${r.path}`).sort()).toEqual([
      `brand-assets/${CO}/fonts/cooper.woff2`,
      `brand-assets/${CO}/logo.png`,
      `template-backgrounds/${CO}/bg.png`,
    ]);
  });

  it("does not name a font whose family no field renders with", () => {
    const { own: refs } = payloadAssetRefs({
      template: TEMPLATE,
      fields: FIELDS,
      brandKit: BRAND_KIT,
      fontAssets: FONT_ASSETS,
      companyId: CO,
    });
    expect(refs.some((r) => r.path.includes("unrelated"))).toBe(false);
  });
});

describe("buildPublicPayload — what does NOT cross the boundary", () => {
  const payload = build();
  const asText = JSON.stringify(payload);

  it("withholds the company id everywhere but inside the signed URLs", () => {
    expect(payload.template.company_id).toBe("");
    expect(payload.brandKit.company_id).toBe("");
    // A signed URL names its object, and every object path starts with the
    // company folder, so the id rides inside each one. That grants nothing
    // (a signature covers exactly one object). Nowhere else.
    const unsigned = asText.replace(/https:\/\/[^"]*\/object\/sign\/[^"]*/g, "");
    expect(unsigned).not.toContain(CO);
  });

  it("withholds the internal template id and every field row id", () => {
    expect(payload.template.id).toBe(SURROGATE_TEMPLATE_ID);
    expect(asText).not.toContain("8f1c0f5e-1111-4444-8888-aaaaaaaaaaaa");
    for (const field of FIELDS) expect(asText).not.toContain(field.id as string);
    const ids = (payload.template.template_fields as Row[]).map((f) => f.id);
    expect(ids).toEqual(["f1", "f2", "f3"]);
  });

  it("withholds the parent id from every field row", () => {
    for (const field of payload.template.template_fields as Row[]) {
      expect(field).not.toHaveProperty("template_id");
    }
  });

  it("withholds build provenance, taxonomy, and timestamps", () => {
    expect(payload.template.autobuild_meta).toBeNull();
    expect(payload.template.category).toBe("");
    expect(payload.template.tags).toEqual([]);
    expect(payload.template.created_at).toBe("");
    expect(asText).not.toContain("internal-model-name");
    expect(asText).not.toContain("How this customer works");
    expect(asText).not.toContain("internal-only");
  });

  it("withholds brand guidelines, the logo pointer, and the kit's fonts", () => {
    expect(payload.brandKit.guidelines).toEqual([]);
    expect(payload.brandKit.primary_logo_asset_id).toBeNull();
    expect(payload.brandKit.heading_font).toBeNull();
    expect(payload.brandKit.body_font).toBeNull();
    expect(asText).not.toContain("Never place the logo on a photograph.");
    expect(asText).not.toContain("dddddddd-4444-4444-8888-dddddddddddd");
  });

  it("withholds palette entries and type styles nothing binds to", () => {
    expect((payload.brandKit.colors as Array<{ key: string }>).map((c) => c.key)).toEqual(["ink"]);
    expect((payload.brandKit.type_styles as Array<{ key: string }>).map((s) => s.key)).toEqual([
      "heading",
    ]);
    expect(asText).not.toContain("Confidential Accent");
    expect(asText).not.toContain("#ABCDEF");
  });

  it("withholds font files for families the schema never renders", () => {
    expect(payload.fontAssets).toHaveLength(1);
    expect(payload.fontAssets[0].name).toBe("Cooper-Bold.woff2");
    expect(asText).not.toContain("unrelated.woff2");
  });
});

describe("buildPublicPayload — what the visitor does receive", () => {
  const payload = build();

  it("keeps everything the canvas renders from", () => {
    expect(payload.template.name).toBe("Speaker announcement");
    expect(payload.template.canvas_width).toBe(1440);
    expect(payload.template.caption_template).toBe("{name} is speaking!");
    expect(payload.template.status).toBe("published");
    const fields = payload.template.template_fields as Row[];
    expect(fields.map((f) => f.field_key)).toEqual(["name", "logo", "headshot"]);
    // The guardrails travel with the field, so what the admin locked stays
    // locked on the public page.
    expect(fields[0].max_length).toBe(40);
    expect(fields[0].required).toBe(true);
    // Optional fields and the relative shrink floor (0040) render the same
    // on the public page as on the fill page.
    expect(fields[0].is_optional).toBe(true);
    expect(fields[0].min_font_scale).toBe("0.75");
  });

  it("replaces every storage reference with a signed URL", () => {
    expect(payload.template.background_storage_path).toContain("/object/sign/");
    const logo = (payload.template.template_fields as Row[])[1];
    expect(logo.static_value).toContain("/object/sign/");
    expect(payload.fontAssets[0].storage_path).toContain("/object/sign/");
    expect(findUnsignedRefs(payload)).toEqual([]);
  });

  it("carries the upload switch and the signature lifetime", () => {
    expect(payload.allowUploads).toBe(true);
    expect(build({ allowUploads: false }).allowUploads).toBe(false);
    expect(payload.assetTtlSeconds).toBe(300);
  });
});

// The workspace's logo rows, as public-template reads them: the kit's
// primary (BRAND_KIT.primary_logo_asset_id) second, with a key in its
// metadata that must stay home.
const LOGOS: Row[] = [
  {
    id: "eeeeeeee-5555-4444-8888-eeeeeeeeeeee",
    storage_path: `brand-assets/${CO}/logos/secondary.png`,
    metadata: { surfaces: ["dark"] },
  },
  {
    id: "dddddddd-4444-4444-8888-dddddddddddd",
    storage_path: `brand-assets/${CO}/logo.png`,
    metadata: { surfaces: ["light"], note: "Not for the public page" },
  },
];

describe("the workspace header (premium polish D19)", () => {
  it("picks the kit's primary logo, else the first, else none", () => {
    expect(pickWorkspaceLogo(BRAND_KIT, LOGOS)).toBe(LOGOS[1]);
    expect(pickWorkspaceLogo({ ...BRAND_KIT, primary_logo_asset_id: null }, LOGOS)).toBe(LOGOS[0]);
    expect(pickWorkspaceLogo(null, LOGOS)).toBe(LOGOS[0]);
    expect(pickWorkspaceLogo(BRAND_KIT, [])).toBeNull();
  });

  it("carries the name and the primary logo, signed, with its surfaces, and nothing else of either row", () => {
    const payload = build({ workspace: { name: "  Acme Studios ", logo: LOGOS[1] } });
    expect(payload.workspace).toEqual({
      name: "Acme Studios",
      logo: { url: SIGNED.get(`brand-assets/${CO}/logo.png`), surfaces: ["light"] },
    });
    const asText = JSON.stringify(payload);
    expect(asText).not.toContain("dddddddd-4444-4444-8888-dddddddddddd");
    expect(asText).not.toContain("Not for the public page");
    expect(findUnsignedRefs(payload)).toEqual([]);
  });

  it("reads an untagged logo as one for both surfaces", () => {
    const untagged = { ...LOGOS[1], metadata: {} };
    expect(
      build({ workspace: { name: "Acme", logo: untagged } }).workspace?.logo?.surfaces,
    ).toEqual(["dark", "light"]);
  });

  it("drops a logo that was not signed, another company's or a missing file, and keeps the name", () => {
    const missing = build({ workspace: { name: "Acme", logo: LOGOS[0] } });
    expect(missing.workspace).toEqual({ name: "Acme", logo: null });
    const foreign = { ...LOGOS[1], storage_path: `brand-assets/${OTHER}/logo.png` };
    expect(build({ workspace: { name: "Acme", logo: foreign } }).workspace?.logo).toBeNull();
    expect(findUnsignedRefs(missing)).toEqual([]);
  });

  it("drops a logo that is not a storage reference at all, which the app never writes", () => {
    for (const storage_path of ["https://cdn.example.com/logo.png", "data:image/png;base64,AAAA"]) {
      const payload = build({ workspace: { name: "Acme", logo: { ...LOGOS[1], storage_path } } });
      expect(payload.workspace).toEqual({ name: "Acme", logo: null });
    }
  });

  it("never refuses a link for its name, even one shaped like a storage path", () => {
    const payload = build({ workspace: { name: "brand-assets/acme", logo: null } });
    expect(payload.workspace?.name).toBe("brand-assets/acme");
    expect(findUnsignedRefs(payload)).toEqual([]);
  });

  it("sends an empty workspace when the caller has none", () => {
    expect(build().workspace).toEqual({ name: "", logo: null });
  });

  it("catches a logo reference that survived unsigned", () => {
    const payload = build();
    const leaky = {
      ...payload,
      workspace: { name: "", logo: { url: `brand-assets/${CO}/logo.png`, surfaces: [] } },
    };
    expect(findUnsignedRefs(leaky)).toEqual([`brand-assets/${CO}/logo.png`]);
  });
});

describe("a link's own page (migration 0053)", () => {
  const LOGO_ID = LOGOS[0].id as string;

  it("heads the page with the logo the link picked, while it is still the workspace's", () => {
    expect(pickLinkLogo({ logo: LOGO_ID }, BRAND_KIT, LOGOS)).toBe(LOGOS[0]);
    // A deleted logo, or another company's id, falls back to the primary.
    expect(pickLinkLogo({ logo: "7c9e6679-7425-40de-944b-e07fc1f90ae7" }, BRAND_KIT, LOGOS)).toBe(
      LOGOS[1],
    );
    expect(pickLinkLogo(null, BRAND_KIT, LOGOS)).toBe(LOGOS[1]);
  });

  it("signs no logo for a page that shows the name or nothing", () => {
    expect(pickLinkLogo({ logo: "name" }, BRAND_KIT, LOGOS)).toBeNull();
    expect(pickLinkLogo({ logo: "none" }, BRAND_KIT, LOGOS)).toBeNull();
  });

  it("sends no page for a link with none, and the header as before", () => {
    const payload = build({ workspace: { name: "Acme", logo: LOGOS[1] } });
    expect(payload.page).toBeNull();
    expect(payload.workspace?.logo?.url).toBe(SIGNED.get(`brand-assets/${CO}/logo.png`));
    expect(build({ page: { heading: null, message: null, style: null } }).page).toBeNull();
  });

  it("carries the words, tidied, and the colors, and nothing else of the style", () => {
    const payload = build({
      page: {
        heading: "  Share that you're\nspeaking  ",
        message: "Add your name and photo.\n\n\n\nThen post it with #Summit.",
        style: {
          logo: "name",
          pageColor: "#0b1f3a",
          stageColor: "#F4EFE6",
          buttonColor: "#C8102E",
          note: "not for visitors",
        },
      },
    });
    expect(payload.page).toEqual({
      heading: "Share that you're speaking",
      message: "Add your name and photo.\n\nThen post it with #Summit.",
      pageColor: "#0B1F3A",
      stageColor: "#F4EFE6",
      buttonColor: "#C8102E",
    });
    expect(JSON.stringify(payload)).not.toContain("not for visitors");
  });

  it("drops colors out of shape and words past the page's limits", () => {
    const payload = build({
      page: {
        heading: "h".repeat(120),
        message: 42,
        style: { pageColor: "red", stageColor: "url(https://evil.example)", buttonColor: "#FFF" },
      },
    });
    expect(payload.page).toEqual({
      heading: "h".repeat(80),
      message: null,
      pageColor: null,
      stageColor: null,
      buttonColor: null,
    });
  });

  it("shows the name with no logo, whatever logo the caller passed", () => {
    const payload = build({
      workspace: { name: "Acme", logo: LOGOS[1] },
      page: { heading: null, message: null, style: { logo: "name" } },
    });
    expect(payload.workspace).toEqual({ name: "Acme", logo: null });
  });

  it("sends no header at all for a page set to show nothing at the top", () => {
    const payload = build({
      workspace: { name: "Acme", logo: LOGOS[1] },
      page: { heading: null, message: null, style: { logo: "none" } },
    });
    expect(payload.workspace).toBeNull();
    expect(JSON.stringify(payload)).not.toContain("Acme");
    expect(findUnsignedRefs(payload)).toEqual([]);
  });

  it("never refuses a link for its words, even ones shaped like a storage path", () => {
    const payload = build({
      page: { heading: `brand-assets/${CO}/logo.png`, message: null, style: null },
    });
    expect(payload.page?.heading).toBe(`brand-assets/${CO}/logo.png`);
    expect(findUnsignedRefs(payload)).toEqual([]);
  });
});

describe("signValue", () => {
  it("blanks an object we failed to sign rather than leaking its path", () => {
    // Empty makes the renderer mark the image unresolved and the export gate
    // refuse. A visitor shipping a PNG with a hole where the logo should be
    // is the worst outcome this feature can produce.
    expect(signValue("brand-assets", `brand-assets/${CO}/missing.png`, new Map())).toBe("");
  });

  it("passes an external URL through untouched", () => {
    expect(signValue("brand-assets", "https://cdn.example.com/a.png", new Map())).toBe(
      "https://cdn.example.com/a.png",
    );
  });

  it("passes a data URL through untouched", () => {
    expect(signValue("brand-assets", "data:image/png;base64,AA", new Map())).toBe(
      "data:image/png;base64,AA",
    );
  });
});

describe("findUnsignedRefs", () => {
  it("catches a storage reference that survived the allowlist", () => {
    const payload = build({ signed: new Map() });
    // Nothing signed → the background blanks, but a reference reaching the
    // payload through a column the builder does not sign must be caught.
    const leaky = {
      ...payload,
      template: {
        ...payload.template,
        background_storage_path: `template-backgrounds/${CO}/bg.png`,
      },
    };
    expect(findUnsignedRefs(leaky)).toEqual([`template-backgrounds/${CO}/bg.png`]);
  });

  it("passes a fully signed payload", () => {
    expect(findUnsignedRefs(build())).toEqual([]);
  });
});

describe("variations", () => {
  const VARIANTS = [
    {
      id: "v-light",
      name: "Light",
      isDefault: true,
      backgroundColor: "#F9F9F8",
      overrides: {
        name: { colorHex: "#101010", x: 999, width: 1 },
        logo: { staticValue: `brand-assets/${CO}/logo-dark.png` },
        ghost: { colorHex: "#000" },
      },
    },
    {
      id: "v-dark",
      name: "Dark",
      backgroundUrl: `template-backgrounds/${CO}/bg-dark.png`,
      overrides: {
        name: { colorHex: "#FFFFFF", typeStyleKey: "never-bound" },
        logo: { staticValue: `brand-assets/${CO}/logo-light.png` },
      },
    },
  ];
  const withVariants: Row = { ...TEMPLATE, variants: VARIANTS };
  const signedAll = new Map([
    ...SIGNED,
    [`brand-assets/${CO}/logo-dark.png`, "https://x/sign/logo-dark?token=D"],
    [`brand-assets/${CO}/logo-light.png`, "https://x/sign/logo-light?token=E"],
    [`template-backgrounds/${CO}/bg-dark.png`, "https://x/sign/bg-dark?token=F"],
  ]);

  it("a template without variations sends null, like every other absent blob", () => {
    expect(build().template.variants).toBeNull();
    expect(build().pinnedVariantId).toBeNull();
  });

  it("names every served variation's objects so the signing check stays exact", () => {
    const refs = payloadAssetRefs({
      template: withVariants,
      fields: FIELDS,
      brandKit: BRAND_KIT,
      fontAssets: FONT_ASSETS,
      companyId: CO,
    }).own.map((r) => `${r.bucket}/${r.path}`);
    expect(refs).toContain(`brand-assets/${CO}/logo-dark.png`);
    expect(refs).toContain(`brand-assets/${CO}/logo-light.png`);
    expect(refs).toContain(`template-backgrounds/${CO}/bg-dark.png`);
  });

  it("unpinned: every variation crosses, whitelisted and signed", () => {
    const payload = build({ template: withVariants, signed: signedAll });
    const variants = payload.template.variants as Row[];
    expect(variants.map((v) => v.id)).toEqual(["v-light", "v-dark"]);
    const light = variants[0].overrides as Record<string, Record<string, unknown>>;
    // A geometry key that somehow landed in the blob does not travel.
    expect(light.name).toEqual({ colorHex: "#101010" });
    // An override for a field that no longer exists does not travel.
    expect(light.ghost).toBeUndefined();
    // Image content overrides are signed like the field's own.
    expect(light.logo.staticValue).toContain("logo-dark?token=D");
    expect((variants[1] as Row).backgroundUrl).toContain("bg-dark?token=F");
    expect(findUnsignedRefs(payload)).toEqual([]);
  });

  it("pinned: exactly one variation crosses, and the others stay home", () => {
    const payload = build({
      template: withVariants,
      signed: signedAll,
      pinnedVariantId: "v-dark",
    });
    const variants = payload.template.variants as Row[];
    expect(variants.map((v) => v.id)).toEqual(["v-dark"]);
    expect(payload.pinnedVariantId).toBe("v-dark");
    expect(JSON.stringify(payload)).not.toContain("logo-dark");
    // And only the pinned variation's objects are asked for.
    const refs = payloadAssetRefs({
      template: withVariants,
      fields: FIELDS,
      brandKit: BRAND_KIT,
      fontAssets: FONT_ASSETS,
      pinnedVariantId: "v-dark",
      companyId: CO,
    }).own.map((r) => r.path);
    expect(refs).not.toContain(`${CO}/logo-dark.png`);
    expect(refs).toContain(`${CO}/logo-light.png`);
  });

  it("a pin to a deleted variation falls back to the default", () => {
    const payload = build({
      template: withVariants,
      signed: signedAll,
      pinnedVariantId: "v-gone",
    });
    expect((payload.template.variants as Row[]).map((v) => v.id)).toEqual(["v-light"]);
  });

  it("a look that recolours a plate or a stroke keeps that colour on the public link", () => {
    const payload = build({
      template: {
        ...TEMPLATE,
        variants: [
          {
            id: "v-plate",
            name: "Plate",
            overrides: { name: { plateColor: "#E4002B", strokeColor: "#0A0A0A" } },
          },
        ],
      },
    });
    const [plate] = payload.template.variants as Row[];
    const overrides = plate.overrides as Record<string, Record<string, unknown>>;
    expect(overrides.name).toEqual({ plateColor: "#E4002B", strokeColor: "#0A0A0A" });
  });

  it("a type style only a served variation binds reaches the kit", () => {
    const unpinned = build({ template: withVariants, signed: signedAll });
    expect((unpinned.brandKit.type_styles as Row[]).map((s) => s.key)).toContain("never-bound");
    // …and stays home when that variation is not served.
    const pinnedLight = build({
      template: withVariants,
      signed: signedAll,
      pinnedVariantId: "v-light",
    });
    expect((pinnedLight.brandKit.type_styles as Row[]).map((s) => s.key)).not.toContain(
      "never-bound",
    );
  });
});

// ---------------------------------------------------------------------------
// The tenant check. Every reference below is a value a company's admin wrote,
// and the service role signs whatever it is handed, so a template holding
// another company's path would read that company's file through a public
// link. Only "{bucket}/{companyId}/…" of the link's own company is signed;
// anything else lands in `foreign`, and the endpoint refuses the link.
// ---------------------------------------------------------------------------

const refsOf = (over: Partial<Parameters<typeof payloadAssetRefs>[0]> = {}) =>
  payloadAssetRefs({
    template: TEMPLATE,
    fields: FIELDS,
    brandKit: BRAND_KIT,
    fontAssets: FONT_ASSETS,
    companyId: CO,
    ...over,
  });

const keys = (refs: StorageRef[]): string[] => refs.map(refKey).sort();

/** FIELDS with one row patched, the way an admin's save would leave it. */
const withField = (fieldKey: string, patch: Row): Row[] =>
  FIELDS.map((f) => (f.field_key === fieldKey ? { ...f, ...patch } : f));

/** The fixture's own three objects, which must keep signing whatever else a
 * test adds. */
const OWN_KEYS = [
  `brand-assets/${CO}/fonts/cooper.woff2`,
  `brand-assets/${CO}/logo.png`,
  `template-backgrounds/${CO}/bg.png`,
];

describe("payloadAssetRefs — only the company's own objects are signed", () => {
  it("a foreign background is never signed", () => {
    const theirs = `template-backgrounds/${OTHER}/1727500000000-bg.png`;
    const { own, foreign } = refsOf({
      template: { ...TEMPLATE, background_storage_path: theirs },
    });
    expect(keys(foreign)).toEqual([theirs]);
    expect(keys(own)).toEqual(OWN_KEYS.filter((k) => !k.includes("/bg.png")));
  });

  it("a foreign static image is never signed, from either bucket", () => {
    for (const theirs of [
      `brand-assets/${OTHER}/logo/1727500000000-logo.png`,
      `template-backgrounds/${OTHER}/elements/1727500000000-r0.png`,
    ]) {
      const { own, foreign } = refsOf({ fields: withField("logo", { static_value: theirs }) });
      expect(keys(foreign)).toEqual([theirs]);
      expect(keys(own)).toEqual(OWN_KEYS.filter((k) => !k.includes("/logo.png")));
    }
  });

  it("a foreign variation override is never signed: its background or its image swap", () => {
    const template: Row = {
      ...TEMPLATE,
      variants: [
        {
          id: "v-borrowed",
          name: "Borrowed",
          backgroundUrl: `template-backgrounds/${OTHER}/1727500000000-bg.png`,
          overrides: { logo: { staticValue: `brand-assets/${OTHER}/logo/1727500000000-logo.png` } },
        },
      ],
    };
    const { own, foreign } = refsOf({ template });
    expect(keys(foreign)).toEqual([
      `brand-assets/${OTHER}/logo/1727500000000-logo.png`,
      `template-backgrounds/${OTHER}/1727500000000-bg.png`,
    ]);
    expect(keys(own)).toEqual(OWN_KEYS);
  });

  it("a foreign font file is never signed", () => {
    // A brand_assets row is the company's own, but its storage_path is a
    // value the admin wrote like any other.
    const fontAssets = [
      { ...FONT_ASSETS[0], storage_path: `${OTHER}/font/1727500000000-cooper.woff2` },
      FONT_ASSETS[1],
    ];
    const { own, foreign } = refsOf({ fontAssets });
    expect(keys(foreign)).toEqual([`brand-assets/${OTHER}/font/1727500000000-cooper.woff2`]);
    expect(keys(own)).toEqual(OWN_KEYS.filter((k) => !k.includes("cooper")));
  });

  it("a foreign mask is never signed", () => {
    const theirs = `template-backgrounds/${OTHER}/masks/1727500000000-0.png`;
    const { own, foreign } = refsOf({ fields: withField("headshot", { mask_url: theirs }) });
    expect(keys(foreign)).toEqual([theirs]);
    expect(keys(own)).toEqual(OWN_KEYS);
  });

  it("holds a bare legacy path and a legacy public URL to the same check", () => {
    const bare = refsOf({
      fields: withField("logo", { static_value: `${OTHER}/logo/1-logo.png` }),
    });
    expect(keys(bare.foreign)).toEqual([`brand-assets/${OTHER}/logo/1-logo.png`]);
    const legacy = refsOf({
      fields: withField("logo", {
        static_value: `https://abcd1234.supabase.co/storage/v1/object/public/brand-assets/${OTHER}/logo.png`,
      }),
    });
    expect(keys(legacy.foreign)).toEqual([`brand-assets/${OTHER}/logo.png`]);
  });

  it("a path that starts in the company's folder and climbs out is foreign", () => {
    for (const theirs of [
      `brand-assets/${CO}/../${OTHER}/logo.png`,
      `brand-assets/${CO}/%2e%2e/${OTHER}/logo.png`,
      `brand-assets/${CO}/logo/../../${OTHER}/logo.png`,
      `${CO}/../${OTHER}/logo.png`,
    ]) {
      const { own, foreign } = refsOf({ fields: withField("logo", { static_value: theirs }) });
      expect(foreign).toHaveLength(1);
      expect(keys(own).some((k) => k.includes(OTHER))).toBe(false);
    }
  });

  it("a folder that only starts with the company id is foreign", () => {
    const { foreign } = refsOf({
      fields: withField("logo", { static_value: `brand-assets/${CO}-x/logo.png` }),
    });
    expect(keys(foreign)).toEqual([`brand-assets/${CO}-x/logo.png`]);
  });

  it("the company's own objects still sign, in every form the app has written", () => {
    const template: Row = {
      ...TEMPLATE,
      // A bare path from a row written before references named their bucket.
      background_storage_path: `${CO}/1727500000000-bg.png`,
      variants: [
        {
          id: "v-dark",
          name: "Dark",
          backgroundUrl: `template-backgrounds/${CO}/1727500000000-bg-dark.png`,
          // The legacy public URL form, from before the private-storage cutover.
          overrides: {
            logo: {
              staticValue: `https://abcd1234.supabase.co/storage/v1/object/public/brand-assets/${CO}/logo/1727500000000-logo-light.png`,
            },
          },
        },
      ],
    };
    const fields = withField("headshot", {
      mask_url: `template-backgrounds/${CO}/masks/1727500000000-0.png`,
    });
    const { own, foreign } = refsOf({ template, fields });
    expect(foreign).toEqual([]);
    expect(keys(own)).toEqual([
      `brand-assets/${CO}/fonts/cooper.woff2`,
      `brand-assets/${CO}/logo.png`,
      `brand-assets/${CO}/logo/1727500000000-logo-light.png`,
      `template-backgrounds/${CO}/1727500000000-bg-dark.png`,
      `template-backgrounds/${CO}/1727500000000-bg.png`,
      `template-backgrounds/${CO}/masks/1727500000000-0.png`,
    ]);
  });

  it("a variation the link does not serve is not named at all, foreign or not", () => {
    const template: Row = {
      ...TEMPLATE,
      variants: [
        { id: "v-mine", name: "Mine", isDefault: true },
        {
          id: "v-borrowed",
          name: "Borrowed",
          backgroundUrl: `template-backgrounds/${OTHER}/1727500000000-bg.png`,
        },
      ],
    };
    const { own, foreign } = refsOf({ template, pinnedVariantId: "v-mine" });
    expect(foreign).toEqual([]);
    expect(keys(own)).toEqual(OWN_KEYS);
    // Served, it refuses.
    expect(refsOf({ template }).foreign).toHaveLength(1);
  });

  it("fails closed when the company id is missing or not a uuid", () => {
    for (const companyId of ["", "co", `${CO}/`]) {
      const { own, foreign } = refsOf({ companyId });
      expect(own).toEqual([]);
      expect(keys(foreign)).toEqual(OWN_KEYS);
    }
  });

  it("a payload built anyway would carry no trace of the foreign object", () => {
    // The endpoint refuses before it builds. Should a future change build
    // regardless, the unsigned foreign value blanks rather than travelling.
    const theirs = `brand-assets/${OTHER}/logo/1727500000000-logo.png`;
    const fields = withField("logo", { static_value: theirs });
    const { own } = refsOf({ fields });
    const signed = new Map([...SIGNED].filter(([k]) => own.some((r) => refKey(r) === k)));
    const payload = build({ fields, signed });
    expect((payload.template.template_fields as Row[])[1].static_value).toBe("");
    expect(JSON.stringify(payload)).not.toContain(OTHER);
  });
});

describe("masks", () => {
  const MASK = `template-backgrounds/${CO}/masks/1727500000000-0.png`;

  it("an image field's mask is signed like its image, so a masked template can be shared", () => {
    const fields = withField("headshot", { mask_url: MASK });
    expect(keys(refsOf({ fields }).own)).toContain(MASK);
    const payload = build({
      fields,
      signed: new Map([...SIGNED, [MASK, "https://x/sign/mask?token=M"]]),
    });
    expect((payload.template.template_fields as Row[])[2].mask_url).toBe(
      "https://x/sign/mask?token=M",
    );
    expect(findUnsignedRefs(payload)).toEqual([]);
  });

  it("an unmasked image field names no mask and keeps its null", () => {
    const fields = withField("headshot", { mask_url: null });
    expect(keys(refsOf({ fields }).own)).toEqual(OWN_KEYS);
    expect((build({ fields }).template.template_fields as Row[])[2].mask_url).toBeNull();
  });
});

describe("depth effects (migration 0048)", () => {
  const grain = [{ type: "noise", color: "#FFFFFF1A", size: 0.5, density: 1 }];
  const glow = [{ type: "dropShadow", x: 0, y: 0, blur: 32, color: "#17FF7E66" }];

  it("carries the canvas effects, and null when there are none", () => {
    expect(
      build({ template: { ...TEMPLATE, canvas_effects: grain } }).template.canvas_effects,
    ).toEqual(grain);
    expect(build().template.canvas_effects).toBeNull();
  });

  it("carries a variation's effects and canvas effects, still without geometry", () => {
    const variants = [
      {
        id: "v-dark",
        name: "Dark",
        isDefault: true,
        canvasEffects: grain,
        overrides: { name: { effects: glow, x: 5 } },
      },
    ];
    const served = build({ template: { ...TEMPLATE, variants } }).template.variants as Row[];
    expect(served[0].canvasEffects).toEqual(grain);
    const overrides = served[0].overrides as Record<string, Record<string, unknown>>;
    expect(overrides.name).toEqual({ effects: glow });
  });
});
