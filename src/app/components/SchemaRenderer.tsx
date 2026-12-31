import React, {
  createContext,
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useContext,
} from "react";
import type {
  BlendMode,
  BrandKit,
  FieldValues,
  TemplateField,
  TemplateSchema,
  TextGradient,
} from "@/lib/types";
import { BLEND_MODES } from "@/lib/types";
import { ErrorBoundary, FieldCrashFallback } from "./ErrorBoundary";
import { useDataUrl } from "@/lib/render/useDataUrl";
import { fitText } from "@/lib/render/autoFit";
import {
  PLATE_PADDING_X_DEFAULT,
  PLATE_PADDING_Y_DEFAULT,
  computeLayout,
  platePad,
  renderedText,
  type Rect,
} from "@/lib/render/layout";
import {
  enforceBackground,
  enforceFieldPalette,
  resolveFieldStyle,
} from "@/lib/brand/resolveStyle";
import { ensureSchemaFontsLoaded } from "@/lib/render/fonts";
import { useFontMeasurer } from "@/lib/render/useFontMeasurer";
import { exportSchemaPng, renderSchemaBlob, type ExportOutcome } from "@/lib/render/exportPng";
import { applyVariantToSchema, getVariant, hiddenFieldKeys } from "@/lib/templates/variants";
import { isLeftOff, paintsNothing, type EmptyFieldsMode } from "@/lib/render/emptyFields";
import { memberValue } from "@/lib/templates/joinedLine";
import { stores } from "@/lib/stores";
import { parseHex } from "@/lib/color";
import { gradientCss, linearGeometry, radialGeometry, svgStops } from "@/lib/render/gradient";
import {
  fieldStroke,
  filterCss,
  innerShadowFrames,
  noiseEffects,
  readEffects,
  strokeReach,
  type FieldStroke,
} from "@/lib/render/effects";
import {
  isCoarseGrain,
  noiseImage,
  noiseLayerCss,
  noisePatternTile,
  type GrainArea,
  type NoiseLayer,
} from "@/lib/render/noise";
import { roundedBoxPath } from "@/lib/render/roundedBox";
import { drawsAsThinRect } from "@/lib/render/thinRect";
import { readVector } from "@/lib/render/vector";
import { clipPathFor } from "@/lib/render/clip";
import { imageRectStyle, readImageRect } from "@/lib/render/imageRect";
import type { CornerRadius, FieldEffect } from "@/lib/types";

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

export interface SchemaRendererHandle {
  /** Renders the canvas to PNG and hands it to the user. Records a
   * `download` usage event on success (unless instrument={false}). */
  exportPng(): Promise<ExportOutcome>;
  /** The PNG bytes and nothing else: no delivery, no usage event. Bulk
   * export's per-row call — the same rasterization path exportPng takes,
   * which is what makes a bulk PNG identical to a downloaded one. */
  renderBlob(): Promise<Blob>;
}

interface SchemaRendererProps {
  schema: TemplateSchema;
  values: FieldValues;
  brandKit: BrandKit | null;
  /** Record open/download usage events (default true; builder previews pass false). */
  instrument?: boolean;
  /** Optional overlay painted in canvas space (Creator field boxes).
   * A function gets the layout's field rects (by field id, canvas px) and
   * the live scale, for chrome that sits on laid-out fields and keeps its
   * on-screen size (the chat's Missing markers). Never exported. */
  overlay?:
    | React.ReactNode
    | ((ctx: { rects: ReadonlyMap<string, Rect>; scale: number }) => React.ReactNode);
  /** Layout warnings for the hosting page (e.g. text that can't fit at its
   * minimum size). Called whenever the layout pass re-runs. */
  onWarnings?(warnings: string[]): void;
  /** Which of the template's variations (colourways) to paint. Resolved
   * ONCE here: the fields and background are merged before anything
   * downstream sees them, so resolveFieldStyle, autoFit, the layout pass
   * and the export all run on an already-merged schema and stay unaware of
   * variations. Absent, unknown, or on a template with no variations, the
   * default look renders — a single-variant template is byte for byte the
   * pre-feature path. */
  variantId?: string | null;
  /** What an empty member field does (render/emptyFields): "placeholder"
   * (default) paints its placeholder, "hideOptional" leaves an empty
   * optional field off, "chat" also paints nothing for an empty required
   * one while keeping its slot. Layout and painting read the same mode, so
   * measurement always agrees with what is painted and exported. */
  emptyFields?: EmptyFieldsMode;
  /** Previews only: paint every image from a copy no longer than this on its
   * long side (render/useDataUrl, loadPreviewUrl). Gallery cards set it so a
   * phone never decodes full-size photos and 2x Figma layers for a
   * thumbnail. Never set on a renderer that exports. */
  previewImageEdge?: number;
}

/** The renderer's preview cap, for the image fields below it. */
const PreviewImageEdge = createContext<number | undefined>(undefined);

/** Renders ANY TemplateSchema onto a live-scaled canvas sized from
 * schema.canvasWidth/Height, using the coordinate/scale/export technique
 * ported from the reference Signature generators. The ONLY thing member input
 * changes is field content — positions and styling are locked in the schema. */
export const SchemaRenderer = forwardRef<SchemaRendererHandle, SchemaRendererProps>(
  function SchemaRenderer(
    {
      schema: source,
      values,
      brandKit,
      instrument = true,
      overlay,
      onWarnings,
      variantId,
      emptyFields = "placeholder",
      previewImageEdge,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    // THE variation insertion point. Same object as `source` when there is
    // nothing to merge, so every memo below keys exactly as it always did.
    const schema = useMemo(() => applyVariantToSchema(source, variantId), [source, variantId]);
    /** The look actually painted, for the usage events — a stale id records
     * the default it fell back to, never the id that was asked for. */
    const renderedVariantId = getVariant(source, variantId)?.id;
    const hiddenKeys = useMemo(() => hiddenFieldKeys(source, variantId), [source, variantId]);
    const background = useDataUrl(schema.backgroundUrl || undefined, previewImageEdge);
    const backgroundDataUrl = background.dataUrl;

    // Live scale-to-fit, generalized from the reference's parentWidth/1440.
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const update = () => {
        setScale(
          Math.min(el.offsetWidth / schema.canvasWidth, el.offsetHeight / schema.canvasHeight, 1),
        );
      };
      update();
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }, [schema.canvasWidth, schema.canvasHeight]);

    // Fixed-width fitting and the layout pass measure real glyphs, so a new
    // measurer comes back whenever a face can have landed, and the layout
    // re-runs with the real metrics instead of the fallback's.
    const { measurer, remeasure } = useFontMeasurer(schema, brandKit);

    // THE layout pass: schema + values in, rects out.
    const layout = useMemo(
      () => computeLayout(schema, values, brandKit, measurer, { emptyFields, hiddenKeys }),
      [schema, values, brandKit, measurer, emptyFields, hiddenKeys],
    );

    // Surface layout warnings (text at its floor that still overflows) to
    // the hosting page — the member is the only one who can shorten it.
    useEffect(() => {
      onWarnings?.(layout.warnings);
    }, [layout, onWarnings]);

    // One instrumentation point covers every template (Feature 3).
    useEffect(() => {
      if (instrument) {
        void stores.usage.record(schema.companyId, schema.id, "open", undefined, renderedVariantId);
      }
    }, [instrument, schema.companyId, schema.id, renderedVariantId]);

    // Exports rasterize the DOM as committed, so the layout must have been
    // measured with the loaded faces first. settleLayout waits for them,
    // re-keys the measurer, and resolves after React commits that pass and
    // the browser paints it. Same faces measure the same, so a canvas that
    // was already right re-renders identically.
    const commitWaiters = useRef<Array<() => void>>([]);
    useEffect(() => {
      for (const resolve of commitWaiters.current.splice(0)) resolve();
    }, [layout]);
    // An export still waiting when the canvas unmounts must not hang; it
    // proceeds to its "Canvas not mounted" error instead.
    useEffect(
      () => () => {
        for (const resolve of commitWaiters.current.splice(0)) resolve();
      },
      [],
    );
    const settleLayout = useCallback(async () => {
      await ensureSchemaFontsLoaded(schema, brandKit);
      await new Promise<void>((resolve) => {
        commitWaiters.current.push(resolve);
        remeasure();
      });
      await nextFrame();
      await nextFrame();
    }, [schema, brandKit, remeasure]);

    const exportPng = useCallback(async () => {
      await settleLayout();
      if (!canvasRef.current) throw new Error("Canvas not mounted");
      const outcome = await exportSchemaPng(schema, canvasRef.current, brandKit);
      // A dismissed share sheet produced no graphic — don't count it.
      if (instrument && outcome !== "canceled") {
        void stores.usage.record(
          schema.companyId,
          schema.id,
          "download",
          undefined,
          renderedVariantId,
        );
      }
      return outcome;
    }, [schema, instrument, brandKit, renderedVariantId, settleLayout]);

    const renderBlob = useCallback(async () => {
      await settleLayout();
      if (!canvasRef.current) throw new Error("Canvas not mounted");
      return renderSchemaBlob(schema, canvasRef.current, brandKit);
    }, [schema, brandKit, settleLayout]);

    useImperativeHandle(ref, () => ({ exportPng, renderBlob }), [exportPng, renderBlob]);

    // Canvas effects: an inner shadow and noise. Other types don't apply to
    // the canvas and are ignored.
    const canvasEffects = useMemo(() => readEffects(schema.canvasEffects), [schema.canvasEffects]);
    const canvasInner = innerShadowFrames(canvasEffects);
    const canvasNoise = useMemo(() => noiseEffects(canvasEffects), [canvasEffects]);

    const tree = (
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden"
        style={{
          aspectRatio: `${schema.canvasWidth} / ${schema.canvasHeight}`,
          // A field with no letter-spacing of its own tracks at 0, never at
          // the interface tracking of the element the graphic sits in.
          letterSpacing: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: schema.canvasWidth,
            height: schema.canvasHeight,
            transform: `scale(${scale})`,
            transformOrigin: "center center",
            position: "absolute",
            flexShrink: 0,
          }}
        >
          <div
            ref={canvasRef}
            style={{
              width: schema.canvasWidth,
              height: schema.canvasHeight,
              position: "relative",
              overflow: "hidden",
              // Its own stacking context, so canvas noise (and any field's
              // zIndex) stays under the builder and Generate overlays.
              isolation: "isolate",
              background: schemaBackgroundCss(schema, brandKit),
            }}
          >
            {schema.backgroundUrl && !backgroundDataUrl && (
              // Not painted yet (or not painted at all) — the export gate
              // reads these markers so it never rasterizes a missing image.
              <div
                data-image-status={background.failed ? "failed" : "loading"}
                data-field-label="the background image"
                style={{ display: "none" }}
              />
            )}
            {backgroundDataUrl && (
              <img
                src={backgroundDataUrl}
                alt=""
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            )}
            {canvasInner.length > 0 && (
              // Under every field: a frame's inner shadow insets its fill.
              <div style={{ ...overlayBase, overflow: "hidden" }}>
                {canvasInner.map((frame, i) => (
                  <div key={i} style={frame} />
                ))}
              </div>
            )}
            {schema.fields.map((field) => {
              // A joined line's value is its filled entries, joined.
              const value = memberValue(field, values);
              // Left off (an empty optional field) or, in a chat, an empty
              // required one: nothing reaches the canvas or the export.
              if (
                isLeftOff(field, value, emptyFields) ||
                paintsNothing(field, value, emptyFields)
              ) {
                return null;
              }
              return (
                <FieldBox
                  key={field.id}
                  field={field}
                  value={value}
                  brandKit={brandKit}
                  templateId={schema.id}
                  rect={layout.fieldRects.get(field.id)}
                  clip={layout.clipRects.get(field.id)}
                  fontSize={layout.fontSizes.get(field.id)}
                  text={layout.texts.get(field.id)}
                />
              );
            })}
            {canvasNoise.length > 0 && (
              // Over every field, as a Figma frame's noise is.
              <GrainOverlay
                layers={canvasNoise}
                width={schema.canvasWidth}
                height={schema.canvasHeight}
                style={{ zIndex: CANVAS_NOISE_Z }}
              />
            )}
          </div>
          {overlay && (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              {typeof overlay === "function"
                ? overlay({ rects: layout.fieldRects, scale })
                : overlay}
            </div>
          )}
        </div>
      </div>
    );
    return <PreviewImageEdge.Provider value={previewImageEdge}>{tree}</PreviewImageEdge.Provider>;
  },
);

/** The renderer's fallback fill — what a field with no explicit fill paints
 * with. Canvas DATA, not chrome: the inspector's add-fill and gradient
 * defaults reuse it so there is exactly one source for the value. */
export const DEFAULT_FILL_HEX = "#111111";

/** Text color: a bound type style's palette key (the one live brand
 * channel) resolves against the kit; otherwise the field's own hex. */
export function resolveColor(
  colorKey: string | undefined,
  colorHex: string | undefined,
  brandKit: BrandKit | null,
): string {
  if (colorKey) {
    const entry = brandKit?.colors.find((c) => c.key === colorKey);
    if (entry) return entry.hex;
  }
  return colorHex ?? DEFAULT_FILL_HEX;
}

/** A rect that is only an outline, one with a fraction of a pixel. */
const isBareOutline = (field: TemplateField): boolean =>
  field.type === "shape" &&
  (field.shape ?? "rect") === "rect" &&
  !field.colorHex &&
  !field.textGradient?.stops.length &&
  !Number.isInteger(fieldStroke(field)?.width ?? 0);

function boxStyle(field: TemplateField, rect?: Rect, clip?: Rect): React.CSSProperties {
  // Positioning ONLY — appearance (including opacity) lives on the content,
  // so the builder can host content inside its own screen-space boxes.
  //
  // With a layout rect (the normal path) the box positions from the pass's
  // top-left-space output — anchor normalization already happened there, and
  // grouped children get their stacked, hugged rects. The legacy branch
  // (translate(-50%,-50%) for center anchors) covers only a caller with no
  // layout, and resolves to the same painted geometry.
  const transforms: string[] = [];
  let [left, top] = rect ? [rect.x, rect.y] : [field.x, field.y];
  // A box is painted from the nearest whole pixel, up to half a pixel off,
  // which would pull an icon's lines apart, and an outline away from the photo
  // it goes round. A transform is never rounded, so the box of either sits on a
  // whole pixel and is moved the rest of the way.
  if (rect && (drawsAsThinRect(field, rect) || isBareOutline(field))) {
    [left, top] = [Math.floor(rect.x), Math.floor(rect.y)];
    if (rect.x !== left || rect.y !== top) {
      transforms.push(`translate(${rect.x - left}px, ${rect.y - top}px)`);
    }
  }
  if (!rect && field.anchor === "center") transforms.push("translate(-50%, -50%)");
  if (field.rotation) transforms.push(`rotate(${field.rotation}deg)`);
  return {
    position: "absolute",
    left,
    top,
    width: rect ? rect.width : field.width,
    height: rect ? rect.height : field.height,
    transform: transforms.join(" ") || undefined,
    // Canvas layer order. Fields array order is the member FORM order; paint
    // order is zIndex (ties fall back to DOM order = form order).
    zIndex: field.zIndex ?? 0,
    // Blend mode (J44) sits here, not on the content: a z-indexed box is its
    // own stacking context, so a mode set inside it would blend with
    // nothing. Here it mixes with everything below it on the canvas, which
    // isolates itself so nothing outside the graphic joins in.
    mixBlendMode: blendModeCss(field.blendMode),
    // Clip content: a stack that clips keeps this box's painting, shadows
    // and all, inside its frame.
    clipPath: rect && clip ? clipPathFor(rect, clip, field.rotation ?? 0) : undefined,
  };
}

/** The CSS mix-blend-mode for a field's blend mode, or undefined at Normal.
 * Stored values are read, not trusted: anything outside the five is
 * Normal. Shared with the builder's interaction boxes. */
export function blendModeCss(mode: unknown): React.CSSProperties["mixBlendMode"] {
  return typeof mode === "string" && (BLEND_MODES as readonly string[]).includes(mode)
    ? (mode as BlendMode)
    : undefined;
}

/** Appearance base for a field's content: fills the positioning parent (the
 * FieldBox wrapper or a builder interaction box) and carries element opacity. */
function contentBaseStyle(field: TemplateField): React.CSSProperties {
  return {
    width: "100%",
    height: "100%",
    // Element opacity (0-100, default 100)
    opacity:
      field.opacity !== undefined ? Math.max(0, Math.min(100, field.opacity)) / 100 : undefined,
    // Flip mirrors the CONTENT inside the box (after box rotation), so it
    // rides along in the builder's interaction boxes and the PNG export the
    // same way opacity does.
    transform:
      field.flipX || field.flipY
        ? `scale(${field.flipX ? -1 : 1}, ${field.flipY ? -1 : 1})`
        : undefined,
  };
}

/** CSS for the shared gradient shape, linear or radial
 * (src/lib/render/gradient.ts). Re-exported for the builder's previews. */
export { gradientCss };

/** Canvas base fill: gradient → color → white. A background image (rendered
 * as an <img> above this) still wins visually. Shared with the builder's
 * edit canvas so every surface paints the same base. */
export function schemaBackgroundCss(
  source: Pick<TemplateSchema, "backgroundColor" | "backgroundGradient">,
  brandKit: BrandKit | null = null,
): string {
  const schema = enforceBackground(source, brandKit);
  const g = schema.backgroundGradient;
  if (g?.stops.length) return gradientCss(g);
  return schema.backgroundColor || "#ffffff";
}

/** Corner radius as CSS, in CANVAS pixels — correct anywhere the element is
 * drawn at canvas scale (the renderer, the export, the builder's scaled
 * content layer). A surface measured in SCREEN pixels must pass its display
 * scale, or the radius comes out wrong by exactly that factor. */
export function cornerRadiusCss(field: TemplateField, scale = 1): string | undefined {
  const r = field.cornerRadius;
  if (!r || (!r.tl && !r.tr && !r.br && !r.bl)) return undefined;
  return `${r.tl * scale}px ${r.tr * scale}px ${r.br * scale}px ${r.bl * scale}px`;
}

/** Text-plate corner radius. Unset renders the pill default — an
 * over-large radius the browser clamps to half the plate's height, so the
 * plate stays a true pill as the text grows. Any AUTHORED value wins,
 * all-zero included (a square plate) — which is why this does not reuse
 * cornerRadiusCss's all-zero → undefined collapse. */
export function plateRadiusCss(field: TemplateField, scale = 1): string {
  const r = field.cornerRadius;
  if (!r) return "9999px";
  return `${r.tl * scale}px ${r.tr * scale}px ${r.br * scale}px ${r.bl * scale}px`;
}

// The plate padding defaults live with the layout pass (the box HUGS text
// plus padding, so layout owns them); re-exported here for the inspector.
export { PLATE_PADDING_X_DEFAULT, PLATE_PADDING_Y_DEFAULT };

interface FieldBoxProps {
  field: TemplateField;
  value: string | undefined;
  brandKit: BrandKit | null;
  /** Display rect from the layout pass (top-left space). Absent → the
   * field's authored geometry, exactly as before the pass existed. */
  rect?: Rect;
  /** The frame a clipping stack keeps this field inside, from the layout
   * pass (top-left space). Absent → the field paints whole. */
  clip?: Rect;
  /** Text size from the layout pass (reflects shrinkToFit). Absent → the
   * field computes its own, renderer-identical. */
  fontSize?: number;
  /** The string the layout pass measured (member text may keep its last two
   * words together). Absent → renderedText, as the host has no pass. */
  text?: string;
  /** The box's painted size, which a hugging pill's outline and a rect
   * shape's are drawn at. Absent → the field's authored size. FieldBox reads
   * it from `rect`; the builder memoizes the content, so it passes numbers. */
  boxWidth?: number;
  boxHeight?: number;
}

/** Positioning wrapper (boxStyle) around the field's visual content. The
 * single member-preview/export render path — behavior must stay identical.
 * The FIELD boundary lives here: one malformed field degrades to a quiet
 * placeholder in its own box; every other field still renders and a member
 * can still fill the rest of the template. Editing the field (a new object)
 * resets the boundary and re-attempts the render. */
export function FieldBox({
  field,
  value,
  brandKit,
  rect,
  clip,
  fontSize,
  text,
  templateId,
}: FieldBoxProps & { templateId?: string }) {
  return (
    <div style={boxStyle(field, rect, clip)}>
      <ErrorBoundary
        level="field"
        context={{ fieldId: field.id, fieldType: field.type, templateId }}
        resetKeys={[field, value]}
        fallback={() => <FieldCrashFallback width={field.width} height={field.height} />}
      >
        <FieldBoxContent
          field={field}
          value={value}
          brandKit={brandKit}
          fontSize={fontSize}
          text={text}
          boxWidth={rect?.width}
          boxHeight={rect?.height}
        />
      </ErrorBoundary>
    </div>
  );
}

/** Content-only variant: identical visuals rendered at the origin, filling a
 * parent sized to field.width × field.height. The builder hosts this inside
 * its screen-space interaction boxes so content moves with the box during
 * drags — no second source of truth, no catch-up jump on release. */
export function FieldBoxContent({
  field: authored,
  value,
  brandKit,
  fontSize,
  text,
  boxWidth,
  boxHeight,
}: FieldBoxProps) {
  // Every colour the field paints held to the palette when the brand forbids
  // off-palette colour; the field itself otherwise.
  const field = useMemo(() => enforceFieldPalette(authored, brandKit), [authored, brandKit]);
  // Static elements carry their own fixed content — member values never apply.
  const effective = field.static ? field.staticValue : value;
  if (field.type === "shape") {
    return <ShapeFieldBox field={field} boxWidth={boxWidth} boxHeight={boxHeight} />;
  }
  if (field.type === "icon") {
    return <IconFieldBox field={field} />;
  }
  if (field.type === "image") {
    // A member image field previews its designed artwork until a value
    // arrives — the image twin of a text field's placeholder copy, and what
    // keeps an imported full-bleed photo visible after Fixed is turned off.
    return <ImageFieldBox field={field} value={effective || field.staticValue} />;
  }
  return (
    <TextFieldBox
      field={field}
      value={effective}
      brandKit={brandKit}
      fontSize={fontSize}
      text={text}
      boxWidth={boxWidth}
      boxHeight={boxHeight}
    />
  );
}

/** Above any field's zIndex: canvas noise covers the whole graphic. */
const CANVAS_NOISE_Z = 2147483000;

/** How far past the text's own box a gradient or grain is painted, in font
 * sizes. A background is only painted inside its element's box, and letters
 * reach past theirs: tails and accents on a tight line, swashes and slanted
 * ends at the sides. Of 749 Google families measured down to a line height
 * of 0, the 30 the app offers and nearly every script and display one, the
 * furthest reaches 1.5. */
const GLYPH_PAINT_ROOM = 2;

/** The size of a text's fill image in boxes of that text, centred on it. An
 * odd number, so whole boxes lie on each side: 20 cover the room down to a
 * line height of 0.1. Past them the image repeats, so no letter goes bare. */
const FILL_BOXES = 41;

/** An absolutely placed layer filling its parent, never hit-testable. */
const overlayBase: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
};

/** One image of coarse grain, as large as it is to be drawn. */
function GrainImage({
  image,
  style,
}: {
  image: ReturnType<typeof noiseImage>;
  style: React.CSSProperties;
}) {
  return (
    <img
      src={image.url}
      alt=""
      style={{
        width: image.width,
        height: image.height,
        maxWidth: "none",
        imageRendering: "pixelated",
        ...style,
      }}
    />
  );
}

/** Grain over an area `width` x `height` px: an element that fills its
 * parent, with `style` added to it and `children` over the grain.
 *
 * Fine grain is the element's own background. Coarser grain is an image in
 * it, and so is any layer beside that one, to keep the layers in order: the
 * bottom one first, as Figma lists them. Those are positioned, so the
 * element is a stacking context to clip them in Safari before 26, as in
 * BoxOverlay. */
export function GrainOverlay({
  layers,
  width,
  height,
  style,
  children,
}: {
  layers: readonly NoiseLayer[];
  width: number;
  height: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}) {
  const grain = useMemo(() => {
    const area = { width, height };
    const coarse = layers.map((layer) => isCoarseGrain(layer, area));
    if (!coarse.includes(true)) return { css: noiseLayerCss(layers) };
    const parts = layers.map((layer, i) =>
      coarse[i] ? (
        <GrainImage
          key={i}
          image={noiseImage(layer, area)}
          style={{ position: "absolute", top: 0, left: 0 }}
        />
      ) : (
        <div key={i} style={{ ...overlayBase, ...noiseLayerCss([layer]) }} />
      ),
    );
    return { css: { overflow: "hidden", isolation: "isolate" } as const, parts };
  }, [layers, width, height]);
  return (
    <div style={{ ...overlayBase, ...grain.css, ...style }}>
      {grain.parts}
      {children}
    </div>
  );
}

/** Inner shadows and noise drawn over a box-shaped element's content,
 * clipped to its corner radius. Null when there is neither.
 *
 * An inner shadow's frame with no blur has no filter of its own, so it is
 * a plain positioned layer, and Safari before 26 drew it whole, outside the
 * box, when the element above it carried a drop shadow or a blur, as a rect
 * shape does (WebKit bug 219520, the fault WRAPPED_IMAGE_BOX answers for a
 * photo). An overlay that holds such a frame is its own stacking context,
 * so the frame paints inside this layer, which clips. A blurred frame is
 * clipped when its own filter is applied and needs nothing. */
function BoxOverlay({
  field,
  effects,
  inset = 0,
}: {
  field: TemplateField;
  effects: FieldEffect[];
  /** How far inside the box it starts, on every side. */
  inset?: number;
}) {
  const radius = field.cornerRadius;
  const frames = innerShadowFrames(effects, radius);
  const noise = noiseEffects(effects);
  if (!frames.length && !noise.length) return null;
  const r = radius ? `${radius.tl}px ${radius.tr}px ${radius.br}px ${radius.bl}px` : undefined;
  const holdsPlainFrame = frames.some((frame) => frame.filter === undefined);
  return (
    <GrainOverlay
      layers={noise}
      width={field.width}
      height={field.height}
      style={{
        inset,
        overflow: "hidden",
        ...(holdsPlainFrame ? { isolation: "isolate" } : {}),
        borderRadius: r,
      }}
    >
      {frames.map((frame, i) => (
        <div key={i} style={frame} />
      ))}
    </GrainOverlay>
  );
}

/** An id unique to this rendered element, for the defs an inline SVG
 * references. The same template often renders several times on one page
 * (the builder's look strip, gallery thumbnails); a url(#id) resolves to
 * the first match in the document, so a per-field id would paint another
 * look's gradient, or nothing when that copy is hidden. */
function useSvgId(): string {
  return useId().replace(/[^\w-]/g, "");
}

/** The patterns fine grain in `field`'s SVG is painted with, each named by
 * `id` and its layer's place. The SVG's user units have to be canvas px, and
 * `x` and `y` whole ones: a browser draws a pattern's tile once, and a tile
 * that then lands between its px has every grain blended with the next.
 *
 * A quarter turn is about the box's centre. When one side is odd that is on
 * a px one way and between two the other, which leaves the box's own px half
 * a px off the canvas's, so the patterns start half a px off as well. */
function GrainPatterns({
  id,
  layers,
  field,
  area,
  x = 0,
  y = 0,
}: {
  id: string;
  layers: readonly NoiseLayer[];
  field: TemplateField;
  area: GrainArea;
  x?: number;
  y?: number;
}) {
  const quarterTurn = Math.abs((field.rotation ?? 0) % 180) === 90;
  const off = quarterTurn ? ((field.width + field.height) / 2) % 1 : 0;
  return (
    <>
      {layers.map((layer, i) => {
        const tile = noisePatternTile(layer, area);
        if (!tile) return null;
        return (
          <pattern
            key={i}
            id={`${id}-${i}`}
            patternUnits="userSpaceOnUse"
            x={x - off}
            y={y - off}
            width={tile.side}
            height={tile.side}
          >
            <image
              href={tile.url}
              width={tile.side}
              height={tile.side}
              preserveAspectRatio="none"
              style={{ imageRendering: "pixelated" }}
            />
          </pattern>
        );
      })}
    </>
  );
}

/** Coarse grain in an SVG whose user units are canvas px, over `area` and
 * repeating from `x`, `y`. The parent cuts it to the art. It is an HTML
 * image, which Safari before 26 keeps sharp where it smooths an SVG one.
 * That Safari also paints anything positioned in a foreignObject somewhere
 * else, so nothing here is. */
function SvgGrainImage({
  layer,
  area,
  x = 0,
  y = 0,
}: {
  layer: NoiseLayer;
  area: { x: number; y: number; width: number; height: number };
  x?: number;
  y?: number;
}) {
  const image = noiseImage(layer, { ...area, x: area.x - x, y: area.y - y });
  return (
    <foreignObject x={x + image.x} y={y + image.y} width={image.width} height={image.height}>
      <GrainImage image={image} style={{ display: "block", pointerEvents: "none" }} />
    </foreignObject>
  );
}

/** No corners at all, which roundedBoxPath would take for a pill. */
const SQUARE: CornerRadius = { tl: 0, tr: 0, br: 0, bl: 0 };
/** What a shape that is only an outline is filled with. */
const NO_FILL = "transparent";

/** The end of a path that keeps a fraction of a pixel: two parts that paint
 * nothing, one at each end of its layer. Firefox trims what a stack clips to
 * the path's own box, which thins the line's edges, and in an export Safari
 * rounds a gradient whose path is one plain rectangle. */
const emptyEnds = (layer: { width: number; height: number }): string =>
  `M0 0ZM${layer.width} ${layer.height}Z`;

/** Figma's five-pointed star, in hundredths of the box. Its tips lie on the
 * ellipse that fills the box, so only the top one touches an edge. The import
 * holds the same box round them (shapeSurface in extract.ts). */
const STAR_POINTS =
  "50,0 61.2257,34.5492 97.5528,34.5492 68.1636,55.9017 79.3893,90.4508 50,69.0983 20.6107,90.4508 31.8364,55.9017 2.4472,34.5492 38.7743,34.5492";

/** Decorative shape: fill = gradient → hex. Rects render
 * as plain divs (corner radius applies); ellipse/triangle/star render as
 * inline SVG so gradients survive the PNG export. The viewBox is the field's
 * real size, so the stroke stays uniform at any aspect ratio.
 *
 * Strokes sit where strokeAlign says, inside by default (the painted size
 * never exceeds the box). Rects: inside is a border-box border; center and
 * outside are an outline offset to straddle or hug the edge, which grows
 * the corner radius outward exactly as those strokes do. Browsers round both
 * down to whole pixels, so a width with a fraction is OutlinedBox's to draw,
 * and whole ones keep the pixels they have. They round a box too, so a rect
 * that is a line, with a fraction in its thickness, is ThinRect's to draw.
 * SVG shapes: inside doubles the stroke and clips it to the shape; center
 * draws it unclipped; outside doubles it and masks the shape's interior away.
 * Center and outside paint beyond the box without moving it. */
function ShapeFieldBox({
  field,
  boxWidth = field.width,
  boxHeight = field.height,
}: Pick<FieldBoxProps, "field" | "boxWidth" | "boxHeight">) {
  const uid = useSvgId();
  const kind = field.shape ?? "rect";
  const outline = fieldStroke(field);
  const { color: stroke, width: strokeW = 0, align = "inside" } = outline ?? {};
  const effects = readEffects(field.effects);
  // Palette shapes always carry a colorHex; only a stroke-only import leaves
  // it unset, and there the outline IS the artwork — no default grey fill.
  const solid = field.colorHex ?? (stroke ? NO_FILL : DEFAULT_FILL_HEX);
  const g = field.textGradient?.stops.length ? field.textGradient : undefined;

  if (kind === "rect") {
    // Drop shadows and blur are the filter; inner shadows and noise
    // overlay the fill inside its corners.
    const rectFilter = filterCss(effects);
    if (outline && !Number.isInteger(outline.width)) {
      const inside = align === "inside";
      // They start where they do beside a border or a CSS outline: past a line
      // inside the box, else at the box's edge, over a center line's near half.
      const overlay = effects.length > 0 && (
        <BoxOverlay field={field} effects={effects} inset={inside ? Math.floor(strokeW) : 0} />
      );
      return (
        <div
          style={{
            ...contentBaseStyle(field),
            position: "relative",
            ...(rectFilter ? { filter: rectFilter } : {}),
          }}
        >
          <OutlinedBox
            fill={g ?? solid}
            outline={outline}
            // No corners are square ones here, where a plate's are a pill's.
            radius={field.cornerRadius ?? SQUARE}
            width={boxWidth}
            height={boxHeight}
          >
            {inside && overlay}
          </OutlinedBox>
          {!inside && overlay}
        </div>
      );
    }
    if (drawsAsThinRect(field, { width: boxWidth, height: boxHeight })) {
      return (
        <div
          style={{
            ...contentBaseStyle(field),
            position: "relative",
            ...(rectFilter ? { filter: rectFilter } : {}),
          }}
        >
          <ThinRect
            fill={g ?? solid}
            radius={field.cornerRadius ?? SQUARE}
            width={boxWidth}
            height={boxHeight}
          />
        </div>
      );
    }
    // Center and outside strokes are one outline, offset so it straddles or
    // hugs the edge; it follows the corner radius outward and paints in a
    // single pass, so there is no seam between two halves.
    let stroked: React.CSSProperties = {};
    if (stroke && align === "inside") {
      stroked = { boxSizing: "border-box", border: `${strokeW}px solid ${stroke}` };
    } else if (stroke) {
      stroked = {
        outline: `${strokeW}px solid ${stroke}`,
        outlineOffset: align === "center" ? `${-strokeW / 2}px` : "0px",
      };
    }
    const radius = cornerRadiusCss(field);
    return (
      <div
        style={{
          ...contentBaseStyle(field),
          background: g ? gradientCss(g) : solid,
          borderRadius: radius,
          ...stroked,
          ...(rectFilter ? { filter: rectFilter } : {}),
          ...(effects.length ? { position: "relative" } : {}),
        }}
      >
        {effects.length > 0 && <BoxOverlay field={field} effects={effects} />}
      </div>
    );
  }

  const gradId = `sp-shape-grad-${uid}`;
  const clipId = `sp-shape-clip-${uid}`;
  const maskId = `sp-shape-mask-${uid}`;
  const noiseId = `sp-shape-noise-${uid}`;
  const paint = g ? `url(#${gradId})` : solid;
  const w = field.width;
  const h = field.height;
  const shapeEl = (extra?: React.SVGProps<SVGElement>) => {
    if (kind === "ellipse") {
      return (
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={w / 2}
          ry={h / 2}
          {...(extra as React.SVGProps<SVGEllipseElement>)}
        />
      );
    }
    const points =
      kind === "triangle"
        ? `${w / 2},0 ${w},${h} 0,${h}`
        : STAR_POINTS.split(" ")
            .map((p) => {
              const [x, y] = p.split(",").map(Number);
              return `${(x / 100) * w},${(y / 100) * h}`;
            })
            .join(" ");
    return <polygon points={points} {...(extra as React.SVGProps<SVGPolygonElement>)} />;
  };
  // A stroke that sits outside the box needs the SVG to paint past its
  // viewport; inside strokes keep today's clipped root.
  const beyond = Boolean(stroke) && align !== "inside";
  let strokeEl: React.ReactNode = null;
  if (stroke && align === "inside") {
    strokeEl = shapeEl({
      fill: "none",
      stroke,
      strokeWidth: strokeW * 2,
      clipPath: `url(#${clipId})`,
    });
  } else if (stroke && align === "center") {
    strokeEl = shapeEl({ fill: "none", stroke, strokeWidth: strokeW });
  } else if (stroke) {
    strokeEl = shapeEl({ fill: "none", stroke, strokeWidth: strokeW * 2, mask: `url(#${maskId})` });
  }
  // Drop shadows follow the shape's alpha; the blur follows them. Inner
  // shadows don't apply to these shapes.
  const svgFilter = filterCss(effects);
  const noise = noiseEffects(effects);
  const box = { x: 0, y: 0, width: w, height: h };
  const coarse = noise.some((layer) => !noisePatternTile(layer, box));
  return (
    <div style={{ ...contentBaseStyle(field), ...(svgFilter ? { filter: svgFilter } : {}) }}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          ...(beyond ? { overflow: "visible" } : {}),
        }}
      >
        <defs>
          {g && <GradientDef id={gradId} gradient={g} />}
          {(coarse || (stroke && align === "inside")) && (
            <clipPath id={clipId}>{shapeEl()}</clipPath>
          )}
          {stroke && align === "outside" && (
            // The mask reaches as far as a mitered corner can (miter limit
            // 4, at twice the stroke width), so sharp tips keep their points.
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x={-strokeW * 8}
              y={-strokeW * 8}
              width={w + strokeW * 16}
              height={h + strokeW * 16}
            >
              <rect
                x={-strokeW * 8}
                y={-strokeW * 8}
                width={w + strokeW * 16}
                height={h + strokeW * 16}
                fill="white"
              />
              {shapeEl({ fill: "black" })}
            </mask>
          )}
          <GrainPatterns id={noiseId} layers={noise} field={field} area={box} />
        </defs>
        {shapeEl({ fill: paint })}
        {noise.map((layer, i) =>
          noisePatternTile(layer, box) ? (
            <React.Fragment key={i}>{shapeEl({ fill: `url(#${noiseId}-${i})` })}</React.Fragment>
          ) : (
            <g key={i} clipPath={`url(#${clipId})`}>
              <SvgGrainImage layer={layer} area={box} />
            </g>
          ),
        )}
        {strokeEl}
      </svg>
    </div>
  );
}

/** The gradient defs a shape or icon paints with: linear rotated about the
 * centre, or radial (gradientCss's two kinds). The gradient's box is the
 * bounding box of whatever it fills. */
function GradientDef({
  id,
  gradient,
}: {
  id: string;
  gradient: NonNullable<TemplateField["textGradient"]>;
}) {
  const stops = gradient.stops.map((s, i) => (
    <stop key={i} offset={`${Math.round(s.position * 10000) / 100}%`} stopColor={s.color} />
  ));
  return gradient.kind === "radial" ? (
    <RadialGradientDef id={id} gradient={gradient}>
      {stops}
    </RadialGradientDef>
  ) : (
    <linearGradient
      id={id}
      gradientTransform={`rotate(${(((gradient.angle - 90) % 360) + 360) % 360}, 0.5, 0.5)`}
    >
      {stops}
    </linearGradient>
  );
}

/** Icon: vector artwork fitted inside the box with its aspect ratio kept
 * (contain, centred), in the field's color. Fill paths are filled, stroke
 * paths are drawn with the vector's line style; a path's own color wins
 * (multi-color art such as a logo). A gradient or grain paints a rect over
 * the whole art and is masked to the paths, so a gradient runs across the
 * icon rather than restarting in each path; it paints after the paths that
 * carry their own color. Drop shadows and blur are the filter, as for
 * shapes; inner shadows don't apply.
 *
 * Grain is drawn in an SVG of its own, over the art, whose user units are
 * canvas px (GrainPatterns). In the viewBox's units a tile is a fraction,
 * and what browsers round off it is enough to blur the grain. */
function IconFieldBox({ field }: { field: TemplateField }) {
  const uid = useSvgId();
  const vector = readVector(field.vector);
  const effects = readEffects(field.effects);
  const filter = filterCss(effects);
  const noise = noiseEffects(effects);
  const base: React.CSSProperties = {
    ...contentBaseStyle(field),
    ...(filter ? { filter } : {}),
    ...(noise.length ? { position: "relative" } : {}),
  };
  if (!vector) return <div style={base} />;
  const [minX, minY, vw, vh] = vector.viewBox;
  const sw = vector.stroke?.width ?? 1;
  const color = field.colorHex ?? DEFAULT_FILL_HEX;
  const g = field.textGradient?.stops.length ? field.textGradient : undefined;
  const gradId = `sp-icon-grad-${uid}`;
  const ownMaskId = `sp-icon-mask-${uid}`;
  const artMaskId = `sp-icon-art-${uid}`;
  const noiseId = `sp-icon-noise-${uid}`;
  // Room for lines drawn on the viewBox edge.
  const pad = sw;
  const area = { x: minX - pad, y: minY - pad, width: vw + pad * 2, height: vh + pad * 2 };
  const draw = (p: (typeof vector.paths)[number], i: number, paint: string) =>
    p.paint === "stroke" ? (
      <path
        key={i}
        d={p.d}
        fill="none"
        stroke={paint}
        strokeWidth={sw}
        strokeLinecap={vector.stroke?.cap ?? "butt"}
        strokeLinejoin={vector.stroke?.join ?? "miter"}
      />
    ) : (
      <path key={i} d={p.d} fill={paint} fillRule={p.fillRule ?? "nonzero"} />
    );
  const fieldPaths = vector.paths.filter((p) => !p.colorHex);
  const iconGrain = () => {
    // Where preserveAspectRatio puts the art: canvas px to a user unit, and
    // the point of the box its own 0,0 lands on.
    const fit = Math.min(field.width / vw, field.height / vh);
    const left = (field.width - vw * fit) / 2 - minX * fit;
    const top = (field.height - vh * fit) / 2 - minY * fit;
    const from = { x: Math.round(left), y: Math.round(top) };
    const px = {
      x: left + area.x * fit,
      y: top + area.y * fit,
      width: area.width * fit,
      height: area.height * fit,
    };
    return (
      <svg style={{ ...overlayBase, width: "100%", height: "100%", overflow: "visible" }}>
        <defs>
          <mask id={artMaskId} maskUnits="userSpaceOnUse" {...px}>
            <g transform={`translate(${left} ${top}) scale(${fit})`}>
              {vector.paths.map((p, i) => draw(p, i, "white"))}
            </g>
          </mask>
          <GrainPatterns id={noiseId} layers={noise} field={field} area={px} {...from} />
        </defs>
        {noise.map((layer, i) => (
          <g key={i} mask={`url(#${artMaskId})`}>
            {noisePatternTile(layer, px) ? (
              <rect {...px} fill={`url(#${noiseId}-${i})`} />
            ) : (
              <SvgGrainImage layer={layer} area={px} {...from} />
            )}
          </g>
        ))}
      </svg>
    );
  };
  return (
    <div style={base}>
      <svg
        viewBox={`${minX} ${minY} ${vw} ${vh}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: "100%", height: "100%", display: "block", overflow: "visible" }}
      >
        <defs>
          {g && <GradientDef id={gradId} gradient={g} />}
          {g && (
            <mask id={ownMaskId} maskUnits="userSpaceOnUse" {...area}>
              {fieldPaths.map((p, i) => draw(p, i, "white"))}
            </mask>
          )}
        </defs>
        {vector.paths.map((p, i) =>
          p.colorHex ? draw(p, i, p.colorHex) : g ? null : draw(p, i, color),
        )}
        {g && <rect {...area} fill={`url(#${gradId})`} mask={`url(#${ownMaskId})`} />}
      </svg>
      {noise.length > 0 && iconGrain()}
    </div>
  );
}

/** An SVG radial gradient matching gradientCss's radial output: centred on
 * `center`, its ellipse `radius` fractions of the box wide and tall. The
 * gradient's own box is the shape's bounding box, so a unit circle scaled
 * by the radii about the centre is that ellipse. */
function RadialGradientDef({
  id,
  gradient,
  children,
}: {
  id: string;
  gradient: NonNullable<TemplateField["textGradient"]>;
  children: React.ReactNode;
}) {
  const { cx, cy, rx, ry } = radialGeometry(gradient);
  return (
    <radialGradient
      id={id}
      cx={cx}
      cy={cy}
      r={1}
      gradientTransform={`translate(${cx} ${cy}) scale(${rx} ${ry}) translate(${-cx} ${-cy})`}
    >
      {children}
    </radialGradient>
  );
}

/** A gradient laid over `box` in an SVG's own px, as gradientCss lays it over
 * an element that size with no border. GradientDef's box is the outline of the
 * path it fills, which for an outlined box is not the box: the fill ends under
 * its line. */
function BoxGradientDef({ id, gradient, box }: { id: string; gradient: TextGradient; box: Rect }) {
  const stops = svgStops(gradient).map((s, i) => (
    <stop key={i} offset={`${s.offset}%`} stopColor={s.color} />
  ));
  if (gradient.kind !== "radial") {
    return (
      <linearGradient id={id} gradientUnits="userSpaceOnUse" {...linearGeometry(gradient, box)}>
        {stops}
      </linearGradient>
    );
  }
  const { cx, cy, rx, ry } = radialGeometry(gradient);
  return (
    <radialGradient
      id={id}
      gradientUnits="userSpaceOnUse"
      cx={0}
      cy={0}
      r={1}
      gradientTransform={`translate(${box.x + cx * box.width} ${box.y + cy * box.height}) scale(${rx * box.width} ${ry * box.height})`}
    >
      {stops}
    </radialGradient>
  );
}

/** A box's fill and its outline: a pill's, painted under its text, and a rect
 * shape's whose outline has a fraction of a pixel.
 *
 * Browsers round a border down to whole pixels, so a 1.5px line would export
 * as 1px: the outline is a stroke along the box's edge instead. A stroke
 * lies half on each side of its path, so inside and outside draw it twice as
 * wide and clip it to their own side. Safari rounds a clip that is one plain
 * rectangle to whole pixels, and the line with it, so with four square corners
 * a line that has a fraction is the ring between two edges of the box, and
 * needs no clip. One of whole pixels keeps the stroke, and the pixels, it had.
 * With no fill it is a ring whatever its corners: it is painted on its own
 * fraction of a pixel (boxStyle), where Chromium and Firefox clip it twice over
 * and thin it.
 *
 * The fill is drawn with the outline, because the box rarely sits on whole
 * pixels (a pill's text sets its width, an import keeps Figma's fractions),
 * and a fill the browser placed by itself would show past the line. The layer
 * has more than the outline's room around it, in whole pixels, because Safari
 * trims what a see-through or blended element paints to that layer's box,
 * rounded.
 *
 * Two soft edges that meet let the ground through, so the fill ends under the
 * middle of a solid line, whichever side of the edge that is on. A see-through
 * line shows the fill under it, so there the fill keeps the box's own edge.
 *
 * The outline takes no room: the box, and a pill's paddings, are the same
 * with it, and center and outside paint past the box.
 *
 * Children paint over the fill and under the line. */
function OutlinedBox({
  fill,
  outline,
  radius,
  width,
  height,
  zIndex,
  children,
}: {
  fill: string | TextGradient;
  outline: FieldStroke;
  /** Absent is a pill, as roundedBoxPath has it. */
  radius: CornerRadius | undefined;
  width: number;
  height: number;
  zIndex?: number;
  children?: React.ReactNode;
}) {
  const uid = useSvgId();
  const clipId = `sp-box-clip-${uid}`;
  const gradId = `sp-box-grad-${uid}`;
  const reach = strokeReach(outline);
  const room = Math.ceil(reach) + 1;
  const layer = { width: width + 2 * room, height: height + 2 * room };
  const box = { x: room, y: room, width, height };
  // A gradient starts where CSS starts one, past the whole pixels of a line
  // inside the box, so it lies as it does beside a border. The gradients an
  // import moves are laid out from there (shapeSurface in extract.ts).
  const under = outline.align === "inside" ? Math.floor(outline.width) : 0;
  const lit = {
    x: room + under,
    y: room + under,
    width: width - 2 * under,
    height: height - 2 * under,
  };
  const edge = (past = 0, asIs = false) => roundedBoxPath(box, radius, past, asIs);
  const solid = parseHex(outline.color)?.a === 1;
  const oneSide = outline.align !== "center";
  const square = radius && !Object.values(radius).some((r) => r > 0);
  const bare = fill === NO_FILL;
  const ring = !Number.isInteger(outline.width) && (square || (bare && oneSide));
  const beyond = outline.align === "outside" ? `M0 0H${layer.width}V${layer.height}H0Z` : "";
  const style: React.CSSProperties = {
    position: "absolute",
    left: -room,
    top: -room,
    ...layer,
    zIndex,
  };
  const clip = oneSide && !ring && (
    <clipPath id={clipId}>
      <path d={beyond + edge()} clipRule="evenodd" />
    </clipPath>
  );
  const filled = (
    <>
      {typeof fill !== "string" && <BoxGradientDef id={gradId} gradient={fill} box={lit} />}
      <path
        d={edge(solid ? reach - outline.width / 2 : 0)}
        fill={typeof fill === "string" ? fill : `url(#${gradId})`}
      />
    </>
  );
  const line = ring ? (
    <path
      d={edge(reach) + edge(reach - outline.width, true) + (bare ? emptyEnds(layer) : "")}
      fill={outline.color}
      fillRule="evenodd"
    />
  ) : (
    <path
      d={edge()}
      fill="none"
      stroke={outline.color}
      strokeWidth={oneSide ? 2 * outline.width : outline.width}
      clipPath={oneSide ? `url(#${clipId})` : undefined}
    />
  );
  if (!children) {
    return (
      <svg style={style}>
        {clip}
        {filled}
        {line}
      </svg>
    );
  }
  return (
    <>
      <svg style={style}>{filled}</svg>
      {children}
      <svg style={style}>
        {clip}
        {line}
      </svg>
    </>
  );
}

/** A rect shape that is a line: a path, which keeps a thickness of 1.5px where
 * a box's background would be rounded to 2px or 1px (thinRect).
 *
 * The layer sits on whole pixels with one to spare on every side, because
 * Safari trims what a see-through or blended element paints to that layer's
 * box, rounded. */
function ThinRect({
  fill,
  radius,
  width,
  height,
}: {
  fill: string | TextGradient;
  radius: CornerRadius;
  width: number;
  height: number;
}) {
  const gradId = `sp-thin-grad-${useSvgId()}`;
  const box = { x: 1, y: 1, width, height };
  const layer = { width: Math.ceil(width) + 2, height: Math.ceil(height) + 2 };
  const path = roundedBoxPath(box, radius) + emptyEnds(layer);
  return (
    <svg style={{ position: "absolute", left: -1, top: -1, ...layer }}>
      {typeof fill !== "string" && <BoxGradientDef id={gradId} gradient={fill} box={box} />}
      <path d={path} fill={typeof fill === "string" ? fill : `url(#${gradId})`} />
    </svg>
  );
}

function TextFieldBox({
  field,
  value,
  brandKit,
  fontSize: layoutFontSize,
  text: layoutText,
  boxWidth,
  boxHeight,
}: FieldBoxProps) {
  // Brand rules engine: properties defined by the bound type style win.
  const style = resolveFieldStyle(field, brandKit);
  // Fixed elements ARE the graphic: their content (falling back to the label)
  // always paints at full strength — the dimmed treatment is only for
  // placeholders a member has yet to fill.
  // The layout pass's string when it ran, so painting and measuring share
  // one string (member text may keep its last two words together).
  const text = layoutText ?? renderedText(field, value);
  const atFullStrength = Boolean(value) || Boolean(field.static);
  // The layout pass owns the size when it ran (identical math, plus
  // shrinkToFit for grouped stacks); the inline computation remains for
  // hosts without a pass (the builder's interaction boxes). Shrink never
  // clips: content that can't fit at the floor overflows visibly and the
  // layout pass warns.
  const fontSize =
    layoutFontSize ??
    fitText(
      {
        ...style,
        // A plate means hug: the box derives from the content, so there is
        // nothing for shrink/fill to fit into — same rule as the layout pass.
        ...(field.plateColor ? { textSizing: "free" as const } : {}),
        multiline: field.type === "multiline",
        width: field.width,
        height: field.height,
      },
      text,
    ).fontSizePx;
  const justify =
    field.align === "center" ? "center" : field.align === "right" ? "flex-end" : "flex-start";
  const alignItems =
    field.verticalAlign === "top"
      ? "flex-start"
      : field.verticalAlign === "bottom"
        ? "flex-end"
        : "center";
  // A plated field's box HUGS the plate (the layout pass sizes it to text +
  // paddings), so the plate fills the box exactly — it can never overflow,
  // and growing the padding grows the box. The text sits inside the plate's
  // padding, placed by the same align/verticalAlign flex the bare box uses.
  // With an outline the plate paints nothing itself: OutlinedBox does.
  const outline = fieldStroke(field);
  const plateStyle: React.CSSProperties | null = field.plateColor
    ? {
        ...(outline
          ? { position: "relative", isolation: "isolate" }
          : { background: field.plateColor, borderRadius: plateRadiusCss(field) }),
        padding: `${field.platePaddingY ?? PLATE_PADDING_Y_DEFAULT}px ${
          field.platePaddingX ?? PLATE_PADDING_X_DEFAULT
        }px`,
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        alignItems,
        justifyContent: justify,
      }
    : null;
  // Drop shadows and blur follow the glyphs (and the plate with its outline,
  // when there is one); inner shadows don't apply to text.
  const effects = readEffects(field.effects);
  const textFilter = filterCss(effects);
  const grain = noiseEffects(effects);
  const textNoise = noiseLayerCss(grain);
  const textColor = resolveColor(style.colorKey, style.colorHex, brandKit);
  const gradient = style.textGradient?.stops.length ? style.textGradient : null;
  // A gradient, grain, or both, painted as backgrounds clipped to the
  // glyphs; the grain layers over the fill, the fill is the last layer.
  let glyphFill: React.CSSProperties = {};
  if (textNoise || gradient) {
    const fill = gradient
      ? gradientCss(gradient, FILL_BOXES)
      : `linear-gradient(${textColor}, ${textColor})`;
    // At least 1px tall, or a line height of 0 would have no image.
    const fillSize = `${FILL_BOXES * 100}% max(${FILL_BOXES * 100}%, 1px)`;
    // Padding makes the room and the margin takes it back, so the text and
    // all that is placed by its box stay put. Whole px, so the paint lands
    // on the pixels it would without the room.
    const room = Math.ceil(fontSize * GLYPH_PAINT_ROOM);
    glyphFill = {
      ...(textNoise
        ? {
            backgroundImage: `${textNoise.backgroundImage}, ${fill}`,
            backgroundSize: `${textNoise.backgroundSize}, ${fillSize}`,
            // The grain starts at the text's own corner.
            backgroundPosition: `${grain.map(() => "0 0").join(", ")}, 50% 50%`,
            imageRendering: "pixelated",
          }
        : { backgroundImage: fill, backgroundSize: fillSize, backgroundPosition: "50% 50%" }),
      // Said for each layer: in the copy of this style the export draws,
      // WebKit 26 gives a value the layers share to the first one only. The
      // clip can be shared, as the copy has it under its -webkit- name too.
      backgroundOrigin: [...grain, fill].map(() => "content-box").join(", "),
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      boxSizing: "content-box",
      padding: room,
      margin: -room,
    };
  }
  const content = (
    <p
      style={{
        fontFamily: style.fontFamily ? `"${style.fontFamily}", sans-serif` : "sans-serif",
        fontWeight: style.fontWeight,
        // Absent stays absent — a legacy field sets neither, so the browser
        // picks exactly the face it picked before these existed.
        fontStyle: style.fontStyle,
        fontStretch: style.fontStretch,
        fontSize,
        color: textColor,
        opacity: atFullStrength ? 1 : 0.55, // placeholder shows the real styling, dimmed
        textAlign: field.align ?? "left",
        textTransform: style.uppercase ? "uppercase" : undefined,
        letterSpacing: style.letterSpacingPx ? `${style.letterSpacingPx}px` : undefined,
        lineHeight: style.lineHeight ?? 1.1,
        whiteSpace: field.type === "multiline" ? "pre-wrap" : "nowrap",
        wordBreak: field.type === "multiline" ? "break-word" : undefined,
        width: field.type === "multiline" ? "100%" : undefined,
        margin: 0,
        ...glyphFill,
      }}
    >
      {text}
    </p>
  );
  return (
    <div
      style={{
        ...contentBaseStyle(field),
        display: "flex",
        alignItems,
        justifyContent: justify,
        ...(textFilter ? { filter: textFilter } : {}),
      }}
    >
      {plateStyle ? (
        <div style={plateStyle}>
          {outline && field.plateColor && (
            <OutlinedBox
              fill={field.plateColor}
              outline={outline}
              radius={field.cornerRadius}
              // A plate is never smaller than its paddings, whatever its box.
              width={Math.max(boxWidth ?? field.width, platePad(field).x)}
              height={Math.max(boxHeight ?? field.height, platePad(field).y)}
              // Under the text, inside the plate's own stacking context.
              zIndex={-1}
            />
          )}
          {content}
        </div>
      ) : (
        content
      )}
    </div>
  );
}

/** An image field's clipping box when an effects wrapper holds it. It is its
 * own stacking context so that a cropped image, which is positioned and so
 * a layer of its own, paints inside the box's layer. Safari before 26 stops
 * clipping the layers it paints straight from an element whose filter moves
 * pixels (the wrapper's drop shadow or blur), and drew the crop whole, over
 * the frame and its corners (WebKit bug 219520). An inner shadow's frame
 * with no blur is such a layer too; BoxOverlay keeps that one in. */
const WRAPPED_IMAGE_BOX: React.CSSProperties = {
  width: "100%",
  height: "100%",
  position: "relative",
  isolation: "isolate",
};

function ImageFieldBox({ field, value }: { field: TemplateField; value: string | undefined }) {
  // EVERY image the canvas paints has to be a data URL before toPng runs.
  // html-to-image refetches remote sources in an isolated context, and when
  // that fetch fails it substitutes an empty string and resolves happily —
  // so a raw Storage URL here exports as a hole in an otherwise fine
  // graphic, with a success message. Admin artwork arrives as a URL; member
  // uploads are already data URLs and pass straight through.
  const previewEdge = useContext(PreviewImageEdge);
  const image = useDataUrl(value || undefined, previewEdge);
  // The alpha mask rides the same data-URL pipeline as the image itself —
  // html-to-image can no more fetch a remote mask than a remote photo. While
  // the field paints an image, a loading/failed mask gates the export too:
  // exporting the photo unmasked would be the wrong shape, silently.
  const mask = useDataUrl(field.maskUrl || undefined, previewEdge);
  const status = !value
    ? undefined
    : image.failed || (field.maskUrl ? mask.failed : false)
      ? "failed"
      : image.loading || (field.maskUrl ? mask.loading : false)
        ? "loading"
        : undefined;
  const maskStyle: React.CSSProperties = mask.dataUrl
    ? {
        WebkitMaskImage: `url(${mask.dataUrl})`,
        maskImage: `url(${mask.dataUrl})`,
        WebkitMaskSize: "100% 100%",
        maskSize: "100% 100%",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
      }
    : {};
  // With effects, opacity and flip move to a wrapper outside the clipped,
  // masked box, so drop shadows and blur (on the wrapper) follow the mask's
  // shape instead of being cut off by it; inner shadows and noise overlay
  // the photo inside the mask. Without effects the markup is today's.
  const effects = readEffects(field.effects);
  // A crop places the image at its own rect inside the box; the box still
  // clips it, with its corners and mask.
  const rect = readImageRect(field.imageRect);
  const box = (
    <div
      data-image-status={status}
      data-field-label={field.label}
      style={{
        ...(effects.length ? WRAPPED_IMAGE_BOX : contentBaseStyle(field)),
        overflow: "hidden",
        borderRadius: cornerRadiusCss(field),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: value ? undefined : "rgba(0,0,0,0.06)",
        border: value ? undefined : "1.5px dashed rgba(0,0,0,0.25)",
        ...maskStyle,
        ...(rect ? { position: "relative" } : {}),
      }}
    >
      {image.dataUrl ? (
        <img
          src={image.dataUrl}
          alt={field.label}
          style={{
            width: "100%",
            height: "100%",
            objectFit: field.objectFit ?? "cover",
            ...(rect ? imageRectStyle(rect) : {}),
          }}
        />
      ) : value ? null : ( // the export gate above will wait or refuse on the marker. // In flight, or gone. Either way there is nothing to paint yet, and
        <span
          style={{
            color: "rgba(0,0,0,0.35)",
            fontSize: Math.max(18, field.width / 14),
            textAlign: "center",
          }}
        >
          {field.label}
        </span>
      )}
      {effects.length > 0 && <BoxOverlay field={field} effects={effects} />}
    </div>
  );
  if (!effects.length) return box;
  const imageFilter = filterCss(effects);
  return (
    <div style={{ ...contentBaseStyle(field), ...(imageFilter ? { filter: imageFilter } : {}) }}>
      {box}
    </div>
  );
}
