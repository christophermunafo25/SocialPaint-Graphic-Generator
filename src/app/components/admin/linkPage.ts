import type { TemplateSchema } from "@/lib/types";
import { getVariant } from "@/lib/templates/variants";

/** A link's own page: the heading its admin wrote for the people opening it
 * (migration 0053). Null is the default, the template's name. The page has
 * no look of its own: every link's page is the same page, under the
 * workspace's primary logo. */
export interface LinkPage {
  heading: string | null;
}

/** The parts of a page that a save changes, and only those, so a save that
 * changes nothing sends nothing and the link's audit trail names only
 * what moved. */
export function pageChanges(before: LinkPage, after: LinkPage): Partial<LinkPage> {
  const changes: Partial<LinkPage> = {};
  if ((before.heading ?? null) !== (after.heading ?? null)) changes.heading = after.heading;
  return changes;
}

/** One of the workspace's logos. */
export interface PageLogoOption {
  id: string;
  url: string;
  surfaces?: Array<"dark" | "light">;
  createdAt: string;
}

/** What the editor knows of the workspace: its name and logos, for the
 * page's header. */
export interface PageContext {
  workspaceName: string;
  logos: PageLogoOption[];
  primaryLogoId: string | null;
}

/** What the top of the page shows, as public-template picks it: the kit's
 * primary logo while it is one of the logos, else the oldest, else the
 * workspace's name. */
export function headerFor(context: PageContext): { logo: PageLogoOption } | { name: string } {
  const { logos, primaryLogoId } = context;
  const byAge = [...logos].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const logo = logos.find((l) => l.id === primaryLogoId) ?? byAge[0] ?? null;
  return logo ? { logo } : { name: context.workspaceName };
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
