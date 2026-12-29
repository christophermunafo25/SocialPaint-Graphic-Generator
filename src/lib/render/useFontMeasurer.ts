import { useCallback, useEffect, useState } from "react";
import type { BrandKit, TemplateSchema } from "../types";
import { createCanvasMeasurer, type LineMeasurer } from "./autoFit";
import { fieldsFontUsage, fontUsageLoaded, loadGoogleFonts } from "./fonts";

/** The measurer to lay a schema out with, and the rule for when to measure
 * again. Layout measures real glyphs, and until a face lands the browser
 * measures the fallback's, so every moment one can have landed hands back a
 * new measurer: key the layout on it. The renderer and the builder share
 * this rule.
 *
 * `brandLoading`, for a caller that can open before the brand has added its
 * uploaded fonts to the page, says it is still doing so. WebKit fires no
 * `loadingdone`, so there a face added after the first ask lands unheard,
 * and the faces are asked for again once this turns false.
 *
 * `remeasure` hands back a new one on demand, for a caller that has waited
 * for the faces itself. */
export function useFontMeasurer(
  schema: Pick<TemplateSchema, "fields">,
  kit: BrandKit | null | undefined,
  brandLoading = false,
): { measurer: LineMeasurer; remeasure: () => void } {
  // One measurer (and its memo) per fonts generation: a webfont landing
  // changes what the same shorthand measures, so the cache must not survive
  // it.
  const [measurer, setMeasurer] = useState(createCanvasMeasurer);
  const remeasure = useCallback(() => setMeasurer(() => createCanvasMeasurer()), []);

  // Best-effort load of every family the schema references (imported Figma
  // fonts and type-style-bound fonts included) so fields render in their
  // designed typeface, and re-measure once those exact faces have loaded.
  // document.fonts.ready alone is not that moment: it can resolve before
  // this schema's stylesheet has even been injected, and then nothing would
  // ever measure again.
  useEffect(() => {
    let live = true;
    const usage = fieldsFontUsage(schema.fields, kit);
    loadGoogleFonts(usage);
    void fontUsageLoaded(usage).then(() => live && remeasure());
    return () => {
      live = false;
    };
  }, [schema, kit, brandLoading, remeasure]);

  // Any later face too: an uploaded brand font registered after mount, or a
  // face the browser only fetched once the painted text asked for it.
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return;
    let live = true;
    void fonts.ready.then(() => live && remeasure());
    fonts.addEventListener?.("loadingdone", remeasure);
    return () => {
      live = false;
      fonts.removeEventListener?.("loadingdone", remeasure);
    };
  }, [remeasure]);

  return { measurer, remeasure };
}
