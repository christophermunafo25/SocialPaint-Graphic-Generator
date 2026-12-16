import React, { useMemo } from "react";
import type { FieldValues, TemplateSchema } from "@/lib/types";
import { useBrand } from "@/lib/brand/BrandContext";
import type { BrandKit } from "@/lib/types";
import { ErrorBoundary } from "./ErrorBoundary";
import { SchemaRenderer } from "./SchemaRenderer";
import type { EmptyFieldsMode } from "@/lib/render/emptyFields";
import photoPlaceholder from "@/assets/socialpaint/photo-placeholder.jpg";

/** A card paints a graphic a few hundred points wide, so no image on it
 * needs more than this many pixels on its long side, even at 3x. */
const CARD_IMAGE_EDGE = 1024;

/** Card-sized live preview of a template (no usage instrumentation). One
 * template that can't render shows a quiet placeholder card; it must never
 * take the whole gallery grid down with it.
 *
 * Under "placeholder" (the default), member photo slots get a standard
 * placeholder portrait: a gallery card should look like a finished graphic,
 * not a form. The other modes show what the member's graphic really holds,
 * so they get no portrait. */
export function TemplateThumbnail({
  template,
  values: seededValues,
  variantId,
  emptyFields = "placeholder",
  brandKit,
}: {
  template: TemplateSchema;
  /** Overrides on top of the placeholders — the Generate results pass their
   * proposal's values so a card previews the actual filled graphic. */
  values?: FieldValues;
  /** Which look to paint; absent = the default. */
  variantId?: string;
  /** What an empty member field does (render/emptyFields). */
  emptyFields?: EmptyFieldsMode;
  /** A kit other than the active workspace's: onboarding draws the new
   * workspace's starters before it becomes the active one. */
  brandKit?: BrandKit | null;
}) {
  const brand = useBrand();
  const kit = brandKit !== undefined ? brandKit : brand.kit;
  const values = useMemo<FieldValues>(() => {
    const out: FieldValues = {};
    if (emptyFields !== "placeholder") return { ...seededValues };
    for (const f of template.fields) {
      // Designed artwork (imported photos) beats the generic portrait —
      // the renderer already falls back to staticValue on its own.
      if (f.type === "image" && !f.static && !f.staticValue) out[f.fieldKey] = photoPlaceholder;
    }
    return { ...out, ...seededValues };
  }, [template, seededValues, emptyFields]);
  return (
    <div className="w-full h-full pointer-events-none">
      <ErrorBoundary
        level="canvas"
        context={{ templateId: template.id }}
        resetKeys={[template, seededValues]}
        fallback={() => (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: "var(--surface-sunken)" }}
          >
            <span className="t-caption-m" style={{ color: "var(--text-secondary)" }}>
              Preview unavailable
            </span>
          </div>
        )}
      >
        <SchemaRenderer
          schema={template}
          values={values}
          brandKit={kit}
          instrument={false}
          variantId={variantId}
          emptyFields={emptyFields}
          previewImageEdge={CARD_IMAGE_EDGE}
        />
      </ErrorBoundary>
    </div>
  );
}
