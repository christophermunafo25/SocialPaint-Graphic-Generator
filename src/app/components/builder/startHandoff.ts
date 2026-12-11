import type { AutoBuildResult, DesignImportResult } from "@/lib/types";

/** How a new template starts, chosen on the New template page (Studio
 * 02): a size tile, Choose a size, or one of the import dialogs. The page
 * hands the choice to the builder, which takes it when it opens on
 * /template-builder/new.
 *
 * It is held here rather than in the address: an import's result is far too
 * large for a URL and means nothing after a reload, and a reload of
 * /template-builder/new, finding nothing handed over, goes to the New
 * template page. */
export type BuilderStart =
  | { kind: "blank"; size: { width: number; height: number } }
  | { kind: "import"; result: DesignImportResult }
  | { kind: "build"; result: AutoBuildResult | DesignImportResult };

let pending: BuilderStart | null = null;

/** The New template page hands a start over, just before it opens the builder. */
export function handOffStart(start: BuilderStart): void {
  pending = start;
}

/** What the builder will take, without taking it. The builder reads this
 * while it renders (twice, under StrictMode) and clears it in an effect. */
export function peekStart(): BuilderStart | null {
  return pending;
}

export function clearStart(): void {
  pending = null;
}
