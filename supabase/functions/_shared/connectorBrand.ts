// What a connected app is told about a company: its brand and its published
// templates, as plain data. Pure, so vitest covers it; the rows come from
// queries the database has already narrowed to one company (0057).

export interface BrandRows {
  company: { id: string; name: string; website: string | null };
  kit: {
    colors: Array<{ key: string; name: string; hex: string; role?: string }> | null;
    type_styles: Array<{
      name: string;
      font?: { family: string };
      weight?: number;
      fontStyle?: string;
      uppercase?: boolean;
      colorKey?: string;
      useFor?: string | null;
    }> | null;
    guidelines: string[] | null;
    primary_logo_asset_id: string | null;
    primary_logo_dark_asset_id: string | null;
    primary_logo_light_asset_id: string | null;
  } | null;
  assets: Array<{ id: string; kind: "logo" | "font" | "image"; name: string }>;
}

/** Drops empty values, so the model reads only what the company has. */
const compact = <T extends Record<string, unknown>>(o: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length),
    ),
  ) as Partial<T>;

export function describeBrand({ company, kit, assets }: BrandRows) {
  const colors = kit?.colors ?? [];
  const colorName = new Map(colors.map((c) => [c.key, c.name]));
  const logoUse = new Map([
    [kit?.primary_logo_asset_id, "main logo"],
    [kit?.primary_logo_dark_asset_id, "for dark backgrounds"],
    [kit?.primary_logo_light_asset_id, "for light backgrounds"],
  ]);
  const logos = assets.filter((a) => a.kind === "logo");
  const photos = assets.filter((a) => a.kind === "image");
  const rules = (kit?.guidelines ?? []).filter((g) => g.trim());
  const missing = [
    !colors.length && "colors",
    !(kit?.type_styles ?? []).length && "type styles",
    !logos.length && "a logo",
    !photos.length && "photos",
    !rules.length && "written rules",
  ].filter((m): m is string => Boolean(m));
  return compact({
    company: company.name,
    website: company.website,
    colors: colors.map((c) => compact({ name: c.name, hex: c.hex, role: c.role })),
    typeStyles: (kit?.type_styles ?? []).map((s) =>
      compact({
        name: s.name,
        font: s.font?.family,
        weight: s.weight,
        italic: s.fontStyle === "italic" || undefined,
        uppercase: s.uppercase || undefined,
        color: s.colorKey && colorName.get(s.colorKey),
        usedFor: s.useFor,
      }),
    ),
    rules,
    logos: logos.map((a) => compact({ name: a.name, use: logoUse.get(a.id) })),
    photos: photos.map((a) => a.name),
    missing,
  });
}

export interface TemplateRows {
  templates: Array<{
    id: string;
    name: string;
    category: string | null;
    canvas_width: number;
    canvas_height: number;
    autobuild_meta: { source?: string } | null;
  }>;
  fields: Array<{
    template_id: string;
    label: string;
    type: string;
    is_static: boolean | null;
    sort_order: number;
  }>;
  appUrl: string;
}

export function describeTemplates({ templates, fields, appUrl }: TemplateRows) {
  return templates.map((t) =>
    compact({
      id: t.id,
      name: t.name,
      category: t.category,
      size: `${t.canvas_width}x${t.canvas_height}`,
      // The six that come with every workspace say nothing about the brand.
      madeBy: t.autobuild_meta?.source === "starter" ? "SocialPaint starter" : "this company",
      fill: fields
        .filter((f) => f.template_id === t.id && !f.is_static)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((f) => f.label),
      link: appUrl && `${appUrl}/templates/${t.id}`,
    }),
  );
}
