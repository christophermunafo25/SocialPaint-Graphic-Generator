import { describe, expect, it, vi } from "vitest";
import {
  MAX_TOKEN_CHARS,
  PAGE_LOGO_GONE,
  TOKEN_BYTES,
  clientIp,
  fontAssetFamily,
  hashToken,
  missingDependencies,
  mintToken,
  pageColumns,
  parseStorageRef,
  refInCompany,
  refWithImpliedBucket,
  referencedColorKeys,
  referencedFontFamilies,
  referencedTypeStyleKeys,
  schemaAssetRefs,
  templateDependencies,
} from "./publicLink.ts";

describe("mintToken", () => {
  it("produces 256 bits as url-safe base64 with no padding", () => {
    const token = mintToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    // 32 bytes → ceil(32/3)*4 = 44 chars, minus one '=' of padding.
    expect(token).toHaveLength(43);
    expect(TOKEN_BYTES).toBe(32);
    expect(token.length).toBeLessThan(MAX_TOKEN_CHARS);
  });

  it("does not repeat", () => {
    const seen = new Set(Array.from({ length: 500 }, () => mintToken()));
    expect(seen.size).toBe(500);
  });
});

describe("hashToken", () => {
  it("is sha-256 hex", async () => {
    // Known vector: sha256("abc").
    expect(await hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("gives different tokens different hashes", async () => {
    const a = await hashToken(mintToken());
    const b = await hashToken(mintToken());
    expect(a).not.toBe(b);
    expect(a).toHaveLength(64);
  });
});

describe("parseStorageRef", () => {
  it("parses bucket-qualified references", () => {
    expect(parseStorageRef("brand-assets/co-uuid/logo.png")).toEqual({
      bucket: "brand-assets",
      path: "co-uuid/logo.png",
    });
    expect(parseStorageRef("template-backgrounds/co-uuid/bg.png")).toEqual({
      bucket: "template-backgrounds",
      path: "co-uuid/bg.png",
    });
  });

  it("parses the legacy public-URL form", () => {
    expect(
      parseStorageRef("https://x.supabase.co/storage/v1/object/public/brand-assets/a/b.png"),
    ).toEqual({ bucket: "brand-assets", path: "a/b.png" });
  });

  it("does NOT match a signed URL", () => {
    // Load-bearing: the payload replaces references with signed URLs, and the
    // browser's resolver must let those through untouched rather than trying
    // to sign them again with an anonymous client.
    expect(
      parseStorageRef(
        "https://x.supabase.co/storage/v1/object/sign/brand-assets/a/b.png?token=eyJ",
      ),
    ).toBeNull();
  });

  it("returns null for anything that is not one of our objects", () => {
    expect(parseStorageRef("data:image/png;base64,AAAA")).toBeNull();
    expect(parseStorageRef("https://cdn.example.com/logo.png")).toBeNull();
    expect(parseStorageRef("")).toBeNull();
    expect(parseStorageRef(null)).toBeNull();
    expect(parseStorageRef("brand-assets/")).toBeNull();
  });
});

describe("refWithImpliedBucket", () => {
  it("gives a bare legacy path the column's bucket", () => {
    expect(refWithImpliedBucket("template-backgrounds", "co-uuid/bg.png")).toEqual({
      bucket: "template-backgrounds",
      path: "co-uuid/bg.png",
    });
  });

  it("leaves a genuinely external URL alone", () => {
    expect(refWithImpliedBucket("brand-assets", "https://cdn.example.com/a.png")).toBeNull();
    expect(refWithImpliedBucket("brand-assets", "data:image/png;base64,AA")).toBeNull();
  });

  it("keeps an explicit bucket over the implied one", () => {
    expect(refWithImpliedBucket("template-backgrounds", "brand-assets/a/b.png")).toEqual({
      bucket: "brand-assets",
      path: "a/b.png",
    });
  });
});

const TYPE_STYLES = [
  { key: "heading", font: { source: "custom", family: "Cooper Display" }, colorKey: "ink" },
  { key: "subhead", font: { source: "google", family: "Inter" }, colorKey: "accent" },
  { key: "unused", font: { source: "google", family: "Oswald" }, colorKey: "secret" },
];

describe("refInCompany", () => {
  const CO = "c0000000-0000-4000-8000-000000000001";
  const OTHER = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

  it("accepts an object in the company's own folder of either bucket", () => {
    expect(refInCompany({ bucket: "brand-assets", path: `${CO}/logo/1-logo.png` }, CO)).toBe(true);
    expect(refInCompany({ bucket: "template-backgrounds", path: `${CO}/1-bg.png` }, CO)).toBe(true);
  });

  it("refuses another company's object, and a climb out of the folder", () => {
    expect(refInCompany({ bucket: "brand-assets", path: `${OTHER}/logo/1-logo.png` }, CO)).toBe(
      false,
    );
    expect(refInCompany({ bucket: "brand-assets", path: `${CO}/../${OTHER}/1.png` }, CO)).toBe(
      false,
    );
  });

  it("checks a reference however it was written", () => {
    for (const [value, expected] of [
      [`brand-assets/${CO}/logo.png`, true],
      [`${CO}/logo.png`, true],
      [`https://x.supabase.co/storage/v1/object/public/brand-assets/${CO}/logo.png`, true],
      [`brand-assets/${OTHER}/logo.png`, false],
      [`${OTHER}/logo.png`, false],
      [`https://x.supabase.co/storage/v1/object/public/brand-assets/${OTHER}/logo.png`, false],
    ] as const) {
      expect(refInCompany(refWithImpliedBucket("brand-assets", value)!, CO)).toBe(expected);
    }
  });
});

describe("what a schema references", () => {
  const fields = [
    { type: "text", type_style_key: "heading", font_family: "Ignored When Bound" },
    { type: "text", type_style_key: null, font_family: "Archivo" },
    { type: "image", type_style_key: null, font_family: null },
  ];

  it("collects only the bound type styles", () => {
    expect([...referencedTypeStyleKeys(fields)]).toEqual(["heading"]);
  });

  it("collects only the palette keys a bound style names", () => {
    // "accent" and "secret" belong to styles nothing binds to, so they never
    // leave the tenant. A field's own colour is a copied hex and carries no
    // palette binding at all.
    expect([...referencedColorKeys(fields, TYPE_STYLES)]).toEqual(["ink"]);
  });

  it("resolves a bound style's family over the field's own", () => {
    const families = referencedFontFamilies(fields, TYPE_STYLES);
    expect([...families].sort()).toEqual(["Archivo", "Cooper Display"]);
    expect(families.has("Ignored When Bound")).toBe(false);
    expect(families.has("Oswald")).toBe(false);
  });
});

describe("fontAssetFamily", () => {
  it("prefers the metadata family", () => {
    expect(
      fontAssetFamily({ name: "Cooper-Bold.woff2", metadata: { family: "Cooper Display" } }),
    ).toBe("Cooper Display");
  });

  it("falls back to the filename without its extension", () => {
    // Must match registerCustomFont in src/lib/render/fonts.ts exactly — a
    // mismatch means a font is filtered out of the payload and the graphic
    // exports in a fallback typeface.
    expect(fontAssetFamily({ name: "Cooper-Bold.woff2", metadata: {} })).toBe("Cooper-Bold");
    expect(fontAssetFamily({ name: "Cooper-Bold", metadata: null })).toBe("Cooper-Bold");
  });
});

describe("schemaAssetRefs", () => {
  it("collects the background and static images, deduplicated", () => {
    const refs = schemaAssetRefs("template-backgrounds/co/bg.png", [
      { type: "image", static_value: "brand-assets/co/logo.png" },
      { type: "image", static_value: "brand-assets/co/logo.png" },
      { type: "text", static_value: "brand-assets/co/never.png" },
    ]);
    expect(refs).toHaveLength(2);
    expect(refs.map((r) => r.path).sort()).toEqual(["co/bg.png", "co/logo.png"]);
  });

  it("ignores a member-filled image, which is a data URL and never in storage", () => {
    expect(schemaAssetRefs(null, [{ type: "image", static_value: null }])).toEqual([]);
  });
});

describe("clientIp", () => {
  it("takes the first hop of x-forwarded-for", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe(
      "203.0.113.9",
    );
  });

  it("falls back through the edge headers, then to a constant", () => {
    expect(clientIp(new Headers({ "cf-connecting-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("templateDependencies", () => {
  const fields = [
    {
      field_key: "logo",
      label: "Logo",
      type: "image",
      is_static: true,
      static_value: "co/logo/a.svg",
    },
    {
      field_key: "photo",
      label: "Photo",
      type: "image",
      is_static: null,
      static_value: "co/x.png",
    },
    { field_key: "headline", label: "Headline", type: "text", is_static: null, static_value: null },
  ];

  it("names the background, fixed images, and variation swaps, once each", () => {
    const deps = templateDependencies(
      {
        background_storage_path: "co/bg.png",
        variants: [
          {
            name: "Dark",
            backgroundUrl: "template-backgrounds/co/dark.png",
            overrides: {
              logo: { staticValue: "brand-assets/co/logo/white.svg" },
              photo: { staticValue: "brand-assets/co/never.png" },
            },
          },
        ],
      },
      fields,
    );
    expect(deps.map((d) => [`${d.ref.bucket}/${d.ref.path}`, d.label])).toEqual([
      ["template-backgrounds/co/bg.png", "background"],
      ["brand-assets/co/logo/a.svg", "Logo"],
      ["template-backgrounds/co/dark.png", "Dark background"],
      ["brand-assets/co/logo/white.svg", "Dark · Logo"],
    ]);
  });

  it("is empty for a template with nothing in storage", () => {
    expect(templateDependencies({ background_storage_path: null, variants: null }, [])).toEqual([]);
  });
});

describe("missingDependencies", () => {
  const CO = "c0000000-0000-4000-8000-000000000001";
  const OTHER = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

  /** A signer over a fixed set of stored objects, recording every call. */
  const storage = (stored: string[]) => {
    const calls: Array<{ bucket: string; paths: string[] }> = [];
    const signable = async (bucket: string, paths: string[]) => {
      calls.push({ bucket, paths });
      return paths.filter((p) => stored.includes(`${bucket}/${p}`));
    };
    return { calls, signable };
  };

  const dep = (bucket: "brand-assets" | "template-backgrounds", path: string, label: string) => ({
    ref: { bucket, path },
    label,
  });

  it("names nothing when every object signs, asking once per bucket", async () => {
    const { calls, signable } = storage([
      `template-backgrounds/${CO}/1-bg.png`,
      `brand-assets/${CO}/logo/1-logo.png`,
      `brand-assets/${CO}/logo/1-logo-dark.png`,
    ]);
    const missing = await missingDependencies(
      [
        dep("template-backgrounds", `${CO}/1-bg.png`, "background"),
        dep("brand-assets", `${CO}/logo/1-logo.png`, "Logo"),
        dep("brand-assets", `${CO}/logo/1-logo-dark.png`, "Dark · Logo"),
      ],
      CO,
      signable,
    );
    expect(missing).toEqual([]);
    expect(calls).toEqual([
      { bucket: "template-backgrounds", paths: [`${CO}/1-bg.png`] },
      { bucket: "brand-assets", paths: [`${CO}/logo/1-logo.png`, `${CO}/logo/1-logo-dark.png`] },
    ]);
  });

  it("names each object that did not sign, by the label the admin knows", async () => {
    const { signable } = storage([`template-backgrounds/${CO}/1-bg.png`]);
    const missing = await missingDependencies(
      [
        dep("template-backgrounds", `${CO}/1-bg.png`, "background"),
        dep("brand-assets", `${CO}/logo/1-logo.png`, "Logo"),
      ],
      CO,
      signable,
    );
    expect(missing).toEqual(["Logo"]);
  });

  it("counts another company's object as missing without ever asking about it", async () => {
    // Stored, so a lookup would say it exists: the answer must not depend on
    // it, and the signer must never see the path.
    const theirs = `${OTHER}/logo/1-logo.png`;
    const { calls, signable } = storage([`brand-assets/${theirs}`]);
    const missing = await missingDependencies(
      [dep("brand-assets", theirs, "Logo"), dep("brand-assets", `${CO}/../${theirs}`, "Badge")],
      CO,
      signable,
    );
    expect(missing).toEqual(["Logo", "Badge"]);
    expect(calls).toEqual([]);
  });

  it("asks nothing for a template with no stored objects", async () => {
    const { calls, signable } = storage([]);
    expect(await missingDependencies([], CO, signable)).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("lets a failed signing call fail the request rather than blame the images", async () => {
    const failing = async () => {
      throw new Error("storage unavailable");
    };
    await expect(
      missingDependencies([dep("brand-assets", `${CO}/logo/1-logo.png`, "Logo")], CO, failing),
    ).rejects.toThrow("storage unavailable");
  });
});

describe("pageColumns", () => {
  const LOGO = "0b5e8f4c-7d3a-4b8e-9c1f-2a6d7e8f9a0b";
  const OTHER = "1c6f9a5d-8e4b-4c9f-8d2a-3b7e8f9a0b1c";
  const logosOf = (ids: string[]) => vi.fn(async (id: string) => ids.includes(id));

  it("writes the columns for exactly the keys the body names", async () => {
    const lookup = logosOf([]);
    expect(await pageColumns({ name: "Partners" }, lookup)).toEqual({ columns: {} });
    expect(await pageColumns({ heading: "  Show   up  ", message: " " }, lookup)).toEqual({
      columns: { heading: "Show up", message: null },
    });
    expect(await pageColumns({ pageStyle: null }, lookup)).toEqual({
      columns: { page_style: null },
    });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("refuses words or a look out of shape, naming the setting", async () => {
    expect(await pageColumns({ heading: "x".repeat(81) }, logosOf([]))).toEqual({
      error: "heading must be at most 80 characters.",
    });
    expect(await pageColumns({ pageStyle: { pageColor: "red" } }, logosOf([]))).toEqual({
      error: "pageStyle.pageColor must be a color written as #RRGGBB.",
    });
  });

  it("keeps a logo only when it is one of the company's own", async () => {
    const lookup = logosOf([LOGO]);
    expect(await pageColumns({ pageStyle: { logo: LOGO, pageColor: "#13233a" } }, lookup)).toEqual({
      columns: { page_style: { logo: LOGO, pageColor: "#13233A" } },
    });
    expect(lookup).toHaveBeenCalledWith(LOGO);
    expect(await pageColumns({ pageStyle: { logo: OTHER } }, lookup)).toEqual({
      error: PAGE_LOGO_GONE,
    });
  });

  it("asks nothing of the database for the name, nothing, or the primary", async () => {
    const lookup = logosOf([]);
    for (const logo of ["name", "none", "primary"]) {
      expect("columns" in (await pageColumns({ pageStyle: { logo } }, lookup))).toBe(true);
    }
    expect(lookup).not.toHaveBeenCalled();
  });

  it("lets a failed lookup throw rather than pass", async () => {
    const failing = async () => {
      throw new Error("database unavailable");
    };
    await expect(pageColumns({ pageStyle: { logo: LOGO } }, failing)).rejects.toThrow(
      "database unavailable",
    );
  });
});
