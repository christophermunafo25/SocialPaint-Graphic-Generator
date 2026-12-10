import {
  BrandStudioIcon,
  BrandTemplatesIcon,
  CreatorIcon,
  GenerateIcon,
  InsightsIcon,
  SettingsIcon,
} from "@/app/components/icons";

/** Each area's icon, the one source for its Nav Item in the Sidebar
 * (2218:588) and the icon that leads its Page Header (4015:764). A page one
 * level down takes its parent area's icon. Generate's is SquarePen, in place
 * of Sparkles (premium polish D19, CJ, 2026-11-25). */
export const AREA_ICON = {
  brandTemplates: BrandTemplatesIcon,
  generate: GenerateIcon,
  templateBuilder: CreatorIcon,
  insights: InsightsIcon,
  brandStudio: BrandStudioIcon,
  settings: SettingsIcon,
} as const;

export type Area = keyof typeof AREA_ICON;
