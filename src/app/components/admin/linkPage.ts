import type { BrandKit, TemplateSchema } from "@/lib/types";
import { PAGE_COLOR_KEYS, type PageStyle } from "@/lib/publicLink/pageStyle";
import { getVariant } from "@/lib/templates/variants";

/** A link's own page (migration 0053): the words its admin wrote for the
 * people opening it, and its look. Null and an empty look are the defaults:
 * no words, the primary logo, and the house colors. */
export interface LinkPage {
  heading: string | null;
  message: string | null;
  pageStyle: PageStyle | null;
}

export const NO_PAGE: LinkPage = { heading: null, message: null, pageStyle: null };

/** Whether a page has anything of its own. */
export function isCustomPage(page: LinkPage): boolean {
  return Boolean(
    page.heading || page.message || (page.pageStyle && Object.keys(page.pageStyle).length > 0),
  );
}

const PAGE_STYLE_KEYS = ["logo", ...PAGE_COLOR_KEYS] as const;

const sameStyle = (a: PageStyle | null, b: PageStyle | null): boolean =>
  PAGE_STYLE_KEYS.every((key) => (a?.[key] ?? null) === (b?.[key] ?? null));

/** The parts of a page that a save changes, and only those, so a save that
 * changes nothing sends nothing and the link's audit trail names only
 * what moved. */
export function pageChanges(before: LinkPage, after: LinkPage): Partial<LinkPage> {
  const changes: Partial<LinkPage> = {};
  if ((before.heading ?? null) !== (after.heading ?? null)) changes.heading = after.heading;
  if ((before.message ?? null) !== (after.message ?? null)) changes.message = after.message;
  if (!sameStyle(before.pageStyle, after.pageStyle)) changes.pageStyle = after.pageStyle;
  return changes;
}

/** One of the workspace's logos, as the editor offers it. */
export interface PageLogoOption {
  id: string;
  name: string;
  url: string;
  surfaces?: Array<"dark" | "light">;
  createdAt: string;
}

/** What the editor knows of the workspace: its name and logos for the logo
 * choice, its brand kit for the graphic and the colors' brand row, and the
 * template the page shows. */
export interface PageContext {
  workspaceName: string;
  logos: PageLogoOption[];
  primaryLogoId: string | null;
  /** Whether `logos` is the workspace's whole list (the brand loaded), so a
   * logo missing from it is truly gone. */
  logosKnown: boolean;
  brandKit?: BrandKit | null;
  template?: TemplateSchema;
}

export const NO_PAGE_CONTEXT: PageContext = {
  workspaceName: "",
  logos: [],
  primaryLogoId: null,
  logosKnown: false,
};

const isLogoMode = (logo: string): boolean => logo === "name" || logo === "none";

export function withStyle<K extends keyof PageStyle>(
  style: PageStyle,
  key: K,
  value: PageStyle[K] | undefined,
): PageStyle {
  const next = { ...style };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

/** A style without a logo that has since left the workspace. The editor
 * already shows the primary in its place, as the page does, and the server
 * refuses an id that is not one of the workspace's logos, so keeping it
 * would block every save. Kept while the logos are not known. */
export function withoutGoneLogo(style: PageStyle, context: PageContext): PageStyle {
  const { logo } = style;
  if (!logo || isLogoMode(logo) || !context.logosKnown) return style;
  return context.logos.some((l) => l.id === logo) ? style : withStyle(style, "logo", undefined);
}

/** The logo "primary" stands for, as public-template picks it: the kit's
 * primary while it is one of the logos, else the oldest. */
function primaryLogo(context: PageContext): PageLogoOption | null {
  const { logos, primaryLogoId } = context;
  const byAge = [...logos].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return logos.find((l) => l.id === primaryLogoId) ?? byAge[0] ?? null;
}

export interface LogoChoice {
  value: string;
  label: string;
}

/** The logo choices: the primary, the workspace's other logos by name, the
 * name instead, or nothing at all. With no logos, the default already shows
 * the name. */
export function logoOptions(context: PageContext): LogoChoice[] {
  const primary = primaryLogo(context);
  if (!primary) {
    return [
      { value: "primary", label: "Workspace name" },
      { value: "none", label: "No logo or name" },
    ];
  }
  return [
    { value: "primary", label: "Primary logo" },
    ...context.logos
      .filter((l) => l.id !== primary.id)
      .map((l) => ({ value: l.id, label: l.name || "Untitled logo" })),
    { value: "name", label: "Workspace name" },
    { value: "none", label: "No logo or name" },
  ];
}

/** What the top of the page shows for a choice: a logo, the name, or
 * nothing. A logo that is gone falls back to the primary, as on the page. */
export function headerFor(
  choice: string | undefined,
  context: PageContext,
): { logo: PageLogoOption } | { name: string } | null {
  if (choice === "none") return null;
  if (choice === "name") return { name: context.workspaceName };
  const logo = context.logos.find((l) => l.id === choice) ?? primaryLogo(context);
  return logo ? { logo } : { name: context.workspaceName };
}

/** The plate a logo asks for, as public-template reads its tag: a logo
 * tagged for no surface in particular sits on either, like one tagged for
 * both. */
export function plateSurfaces(surfaces: PageLogoOption["surfaces"]): string {
  return (surfaces && surfaces.length > 0 ? surfaces : ["dark", "light"]).join(" ");
}

/** The template as a link serves it, as servedVariants in
 * supabase/functions/_shared/publicTemplate.ts narrows it: a pinned link
 * opens on its one variation (the default, then the first, when the pin
 * names one since deleted), an unpinned one offers them all. */
export function servedTemplate(
  template: TemplateSchema,
  pinnedVariantId: string | null | undefined,
): TemplateSchema {
  if (!pinnedVariantId || !template.variants?.length) return template;
  const pinned = getVariant(template, pinnedVariantId);
  return pinned ? { ...template, variants: [pinned] } : template;
}
