// Shared design extraction. Runs in Deno (Supabase Edge).
//
// Every import source (Figma today, Canva behind its flag) reduces to the
// same two questions: what does the frame look like (a background PNG), and
// what elements are on it (exact geometry + typography). ExtractionResult is
// that common shape; the auto-build engine consumes it without knowing which
// source produced it.

import {
  cornersOf,
  IDENTITY,
  matrixOf,
  multiply,
  vectorOf,
  type ImportedVector,
  type Matrix,
} from "./figmaVector.ts";
import type { JoinedEntry } from "./joinedLine.ts";
import { movedGradient, type GradientSurface } from "./linearGradient.ts";

export interface FigmaPaint {
  type: string;
  visible?: boolean;
  opacity?: number;
  color?: { r: number; g: number; b: number; a?: number };
  gradientStops?: Array<{
    position: number;
    color: { r: number; g: number; b: number; a?: number };
  }>;
  gradientHandlePositions?: Array<{ x: number; y: number }>;
  imageRef?: string;
  scaleMode?: string;
  imageTransform?: number[][];
  /** How far an image is turned in its box, and Figma's changes to its colors. */
  rotation?: number;
  filters?: Record<string, number>;
  blendMode?: string;
}

/** The limits a layer inside auto layout keeps to. */
interface SizeLimits {
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
}

export interface FigmaNode extends SizeLimits {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  characters?: string;
  opacity?: number;
  /** Uniform corner radius, or per-corner [tl, tr, br, bl]. */
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
  effects?: FigmaEffect[];
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  /** 2×3 affine relative to the parent — the ONLY place rotation lives, so a
   * layer in a turned frame reads as upright here (aroundChildren).
   * Present when the tree is fetched with geometry=paths. */
  relativeTransform?: number[][];
  /** The node's true (unrotated) size. absoluteBoundingBox on a rotated
   * node is the axis-aligned bounding box — larger and misplaced. */
  size?: { x: number; y: number };
  /** Vector fill paths (geometry=paths). Presence means the artwork is
   * reconstructible from properties; absence means raster-only. */
  fillGeometry?: Array<{ path?: string; windingRule?: string }>;
  /** Stroke outlines as fill paths (geometry=paths). */
  strokeGeometry?: Array<{ path?: string; windingRule?: string }>;
  /** The box the node paints into, effects and outside strokes included. */
  absoluteRenderBounds?: { x: number; y: number; width: number; height: number } | null;
  blendMode?: string;
  isMask?: boolean;
  /** How a mask node clips: "VECTOR" (outline), "ALPHA", or "LUMINANCE". */
  maskType?: string;
  clipsContent?: boolean;
  arcData?: { startingAngle: number; endingAngle: number; innerRadius: number };
  /** Per-character style run table — any nonzero entry means mixed styling
   * a single field cannot represent. */
  characterStyleOverrides?: number[];
  /** What each run in that table changes. */
  styleOverrideTable?: Record<string, RunStyle>;
  /** "ORDERED" or "UNORDERED" for each line that is a list item, "NONE" for
   * the others. */
  lineTypes?: string[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  strokeAlign?: string;
  strokeDashes?: number[];
  individualStrokeWeights?: { top: number; right: number; bottom: number; left: number };
  style?: {
    /** "CAP_HEIGHT": the text box is trimmed to the cap height above the
     * first line and to the baseline below the last. */
    leadingTrim?: string;
    fontFamily?: string;
    fontPostScriptName?: string;
    fontWeight?: number;
    fontSize?: number;
    italic?: boolean;
    textAlignHorizontal?: string;
    textAlignVertical?: string;
    textCase?: string;
    textDecoration?: string;
    letterSpacing?: number;
    lineHeightPx?: number;
    lineHeightPercentFontSize?: number;
    /** The room Figma leaves between two paragraphs, and before the first
     * word of each. */
    paragraphSpacing?: number;
    paragraphIndent?: number;
    /** How many lines it shows before it cuts the rest off. */
    maxLines?: number;
    /** "WIDTH_AND_HEIGHT" (auto width), "HEIGHT" (auto height), "NONE" or
     * absent (fixed size), "TRUNCATE" (fixed, read as fixed). */
    textAutoResize?: string;
  };
  fills?: FigmaPaint[];
  children?: FigmaNode[];
  /** Auto layout, as the REST API sends it: read for the edge a hugging
   * pill holds and the room a text box is given (import intent, Phase 1),
   * and for the stacks an import proposes (autoLayout.ts). Absent on a node
   * without auto layout. */
  layoutMode?: string;
  primaryAxisAlignItems?: string;
  counterAxisAlignItems?: string;
  primaryAxisSizingMode?: string;
  counterAxisSizingMode?: string;
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  itemSpacing?: number;
  /** How this node sizes inside its auto layout parent: FIXED, HUG, FILL. */
  layoutSizingHorizontal?: string;
  layoutSizingVertical?: string;
  /** "ABSOLUTE": placed by hand inside an auto layout parent. */
  layoutPositioning?: string;
  /** "WRAP": an auto layout that wraps onto more lines, `counterAxisSpacing`
   * apart. */
  layoutWrap?: string;
  counterAxisSpacing?: number;
  /** 1: this child fills its auto layout parent's main axis. */
  layoutGrow?: number;
  /** How the node holds its place when its parent resizes. */
  constraints?: { horizontal?: string; vertical?: string };
}

/** One Figma effect as the REST API sends it (only the keys the import
 * reads). */
export interface FigmaEffect {
  type: string;
  visible?: boolean;
  color?: { r: number; g: number; b: number; a?: number };
  offset?: { x: number; y: number };
  radius?: number;
  spread?: number;
  /** NOISE only. */
  noiseType?: string;
  noiseSize?: number;
  density?: number;
}

export const toHex = (c: { r: number; g: number; b: number }): string =>
  "#" +
  [c.r, c.g, c.b]
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase();

/** CSS color for a Figma color: hex when opaque, rgba() when translucent. */
export const toCssColor = (c: { r: number; g: number; b: number; a?: number }): string =>
  (c.a ?? 1) >= 1
    ? toHex(c)
    : `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${(c.a ?? 1).toFixed(3)})`;

/** #RRGGBB when opaque, #RRGGBBAA otherwise, folding a paint's opacity into
 * the color's alpha: the shape every field color with alpha uses. */
export const toHexAlpha = (c: { r: number; g: number; b: number; a?: number }, opacity = 1) => {
  const a = Math.max(0, Math.min(1, (c.a ?? 1) * opacity));
  if (a >= 1) return toHex(c);
  return (
    toHex(c) +
    Math.round(a * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase()
  );
};

/** A field effect in the shape TemplateField.effects stores (mirrors
 * FieldEffect in src/lib/types.ts, which Edge code can't import). */
export type ImportedEffect =
  | {
      type: "dropShadow" | "innerShadow";
      x: number;
      y: number;
      blur: number;
      spread?: number;
      color: string;
    }
  | { type: "layerBlur"; radius: number }
  | { type: "noise"; color: string; size: number; density: number; seed?: number };

/** Effect types a lifted node can carry as properties. Anything else (a
 * background blur, Figma's newer texture and glass effects) can't be drawn,
 * so a node holding one keeps its exact render instead. */
const CARRIED_EFFECTS = new Set(["DROP_SHADOW", "INNER_SHADOW", "LAYER_BLUR", "NOISE"]);

const visibleEffects = (node: { effects?: FigmaEffect[] }): FigmaEffect[] =>
  (node.effects ?? []).filter((e) => e.visible !== false);

/** True when every visible effect on the node can ride as a property. */
export const effectsRepresentable = (node: { effects?: FigmaEffect[] }): boolean =>
  visibleEffects(node).every((e) => CARRIED_EFFECTS.has(e.type));

/** A shadow's offset on an element `turn` degrees round. Figma drops a shadow
 * the same way on the page however its layer is turned, and the renderer turns
 * it along with the element, so here it is turned back. */
function shadowOffset(e: FigmaEffect, turn = 0): { x: number; y: number } {
  const { x = 0, y = 0 } = e.offset ?? {};
  if (!turn) return { x, y };
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return { x: px(x * cos + y * sin) || 0, y: px(y * cos - x * sin) || 0 }; // never -0
}

/** The node's visible effects as field effects, in Figma's order, or
 * undefined when it has none. Effects that paint nothing (zero alpha, zero
 * radius) are dropped. `innerShadow` is false for fields whose renderer
 * ignores inner shadows (text, non-rect shapes), and those are said once.
 * `turn` is how far the shadows are turned back (shadowOffset). */
export function effectsOf(
  node: { effects?: FigmaEffect[] },
  warn: (issue: string, severity?: "info" | "degraded") => void,
  opts: { innerShadow?: boolean; turn?: number } = {},
): ImportedEffect[] | undefined {
  const out: ImportedEffect[] = [];
  let droppedInner = false;
  for (const e of visibleEffects(node)) {
    if (!CARRIED_EFFECTS.has(e.type)) {
      warn(`${e.type.toLowerCase().replace(/_/g, " ")} isn't reproduced on this layer.`);
      continue;
    }
    const alpha = e.color?.a ?? 1;
    if (e.type === "DROP_SHADOW" || e.type === "INNER_SHADOW") {
      if (!e.color || alpha <= 0) continue;
      if (e.type === "INNER_SHADOW" && opts.innerShadow === false) {
        droppedInner = true;
        continue;
      }
      out.push({
        type: e.type === "DROP_SHADOW" ? "dropShadow" : "innerShadow",
        ...shadowOffset(e, opts.turn),
        blur: e.radius ?? 0,
        ...(e.spread ? { spread: e.spread } : {}),
        color: toHexAlpha(e.color),
      });
    } else if (e.type === "LAYER_BLUR") {
      if ((e.radius ?? 0) > 0) out.push({ type: "layerBlur", radius: e.radius! });
    } else if (e.type === "NOISE") {
      if (!e.color || alpha <= 0) continue;
      if (e.noiseType && e.noiseType !== "MONOTONE") {
        warn(`${e.noiseType.toLowerCase()} noise imported as one-color grain.`, "info");
      }
      out.push({
        type: "noise",
        color: toHexAlpha(e.color),
        size: e.noiseSize ?? 1,
        density: e.density ?? 1,
        // A fixed pattern, so every export of the imported template matches.
        seed: 1,
      });
    }
  }
  if (droppedInner) warn("inner shadows on this layer aren't reproduced.", "info");
  return out.length ? out : undefined;
}

// ---------------------------------------------------------------------------
// Warnings — structured so the builder can point at the layer that degraded,
// with a joined-string form for the existing UI.
// ---------------------------------------------------------------------------

export interface ImportWarning {
  layer: string;
  nodeId: string;
  issue: string;
  severity: "info" | "degraded";
}

export const warningStrings = (warnings: ImportWarning[]): string[] =>
  warnings.map((w) => `"${w.layer}": ${w.issue}`);

export interface SuggestedField {
  id: string;
  label: string;
  fieldKey: string;
  type: "text" | "multiline" | "image" | "shape" | "icon";
  sourceNodeId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees about the box center, CSS convention (clockwise positive).
   * A rotated element lands with anchor "center": x/y are the box center —
   * exactly the rotation origin the renderer uses. */
  rotation?: number;
  anchor?: "topLeft" | "center";
  fontFamily?: string;
  /** Disambiguates the exact face ("Display SemiBold" vs a generic
   * SemiBold) when matching uploaded brand fonts. */
  fontPostScriptName?: string;
  fontWeight?: number;
  fontStyle?: "normal" | "italic";
  fontSizePx?: number;
  colorHex?: string;
  /** Gradient fill (text or shape) — wins over colorHex when set. Matches
   * TextGradient: linear along `angle`, or radial from `center` to `radius`
   * (fractions of the box). */
  textGradient?: ImportedGradient;
  align?: "left" | "center" | "right";
  verticalAlign?: "top" | "middle" | "bottom";
  uppercase?: boolean;
  letterSpacingPx?: number;
  lineHeight?: number;
  placeholder?: string;
  textSizing?: "free" | "shrink";
  /** Relative shrink floor, matching TemplateField.minFontScale. */
  minFontScale?: number;
  objectFit?: "cover" | "contain";
  /** Member text: the character limit a keyed layer declares (`max`),
   * matching TemplateField.maxLength (import intent, Phase 1). */
  maxLength?: number;
  /** Element opacity 0–100, only when the node is not fully opaque. */
  opacity?: number;
  /** Per-corner radius, matching TemplateField.cornerRadius. */
  cornerRadius?: { tl: number; tr: number; br: number; bl: number };
  /** Shape fields: which primitive to draw. */
  shape?: "rect" | "ellipse" | "triangle" | "star";
  /** The stroke of a shape, or of the plate behind a text field, matching
   * TemplateField.strokeColor (#RRGGBB or #RRGGBBAA), strokeWidthPx and
   * strokeAlign (absent: inside). */
  strokeColor?: string;
  strokeWidthPx?: number;
  strokeAlign?: "center" | "outside";
  /** Drop and inner shadows, layer blur and grain, matching
   * TemplateField.effects (brand-system Phase 4). */
  effects?: ImportedEffect[];
  /** Icon fields: the artwork rebuilt from the node's own paths, matching
   * TemplateField.vector (brand-system Phase 4). */
  vector?: ImportedVector;
  /** Text fields: plate behind the text (a fused pill), matching
   * TemplateField.plateColor / platePaddingX / platePaddingY. */
  plateColor?: string;
  platePaddingX?: number;
  platePaddingY?: number;
  /** Every imported element lands FIXED — the design stays exactly as
   * drawn, and the admin opts elements IN to being member fields. Text
   * carries its source copy as the fixed content; image staticValue is
   * filled by the caller after rendering the node. */
  static?: boolean;
  staticValue?: string;
  /** Import-internal: this image field's children were lifted as their own
   * fields, so its artwork must be the bare image FILL (resolved via
   * /v1/files/{key}/images), never a node render — a node render would bake
   * the lifted children into the pixels twice. Stripped before the response. */
  fillImageRef?: string;
  /** Import-internal: render THIS node alone as the field's alpha mask (a
   * custom-shape mask group). The caller re-hosts the render into maskUrl
   * and strips this. */
  maskNodeId?: string;
  /** Image fields: alpha-mask source, matching TemplateField.maskUrl. */
  maskUrl?: string;
  /** Image fields: where the image sits inside the box, as fractions of
   * the box, matching TemplateField.imageRect (brand-system Phase 4). */
  imageRect?: ImportedRect;
  /** Text fields: a joined line read from a row of text layers
   * (joinedLineImport.ts), matching TemplateField.entries and joiner. An
   * absent joiner is ", ". */
  entries?: JoinedEntry[];
  joiner?: string;
}

/** An image's rect inside a box, as fractions of the box. */
export interface ImportedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const r4 = (v: number) => Math.round(v * 10000) / 10000 || 0; // never -0

/** Where an image fill's image sits inside its own layer, as fractions of
 * the layer: undefined for FILL (a centred cover, the renderer's default),
 * the crop window turned inside out for CROP and STRETCH with a transform
 * (rows [a, c, tx] / [b, d, ty] map the layer onto the image), and null for
 * what a rect can't say (FIT, TILE, a STRETCH with no transform, a rotated
 * or skewed crop). The rect is drawn with cover, so a stretch that changes
 * the image's proportions lands at its own proportions instead. */
export function cropRectOf(fill: FigmaPaint): ImportedRect | null | undefined {
  if (!fill.scaleMode || fill.scaleMode === "FILL") return undefined;
  const t = fill.imageTransform;
  if ((fill.scaleMode !== "CROP" && fill.scaleMode !== "STRETCH") || !t) return null;
  const [a, c, tx] = t[0] ?? [];
  const [b, d, ty] = t[1] ?? [];
  if (!(a > 0) || !(d > 0) || Math.abs(b ?? 0) > 1e-4 || Math.abs(c ?? 0) > 1e-4) return null;
  return { x: r4(-(tx ?? 0) / a), y: r4(-(ty ?? 0) / d), width: r4(1 / a), height: r4(1 / d) };
}

/** A node's rounded corners in the field shape, or undefined when square. */
export function cornerRadiusOf(node: {
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
}): { tl: number; tr: number; br: number; bl: number } | undefined {
  const r = node.rectangleCornerRadii;
  if (r?.length === 4 && r.some((v) => v > 0)) {
    return { tl: r[0], tr: r[1], br: r[2], bl: r[3] };
  }
  if (node.cornerRadius && node.cornerRadius > 0) {
    const v = node.cornerRadius;
    return { tl: v, tr: v, br: v, bl: v };
  }
  return undefined;
}

/** Element opacity as the field stores it (0–100), or undefined at full. */
export const opacityOf = (node: FigmaNode): number | undefined =>
  node.opacity !== undefined && node.opacity < 1 ? Math.round(node.opacity * 100) : undefined;

/** Whether a transform mirrors: a mirror flips the sign of the determinant. */
const flips = ([a, b, c, d]: Matrix): boolean => a * d - c * b < 0;

/** Mirrored by itself. */
export const mirrored = ({ relativeTransform: m }: { relativeTransform?: number[][] }): boolean =>
  !!m && flips(matrixOf(m));

/** The turn in a transform's first column, in degrees, or undefined when there
 * is none.
 *
 * Figma's matrix encodes its CCW-positive rotation (their own formula is
 * atan2(-m10, m00)); TemplateField.rotation is CSS/canvas CW-positive (the
 * Canva path already lands CW degrees), so the sign flips here: for a node
 * Figma shows tilted A° counter-clockwise, m10 = -sin(A) and this yields
 * -A — which CSS rotate() renders as A° counter-clockwise. Verified against
 * both conventions; do not "simplify" the sign away. */
function degreesOf(a: number, b: number): number | undefined {
  const rotation = Math.atan2(b, a) * (180 / Math.PI);
  return Math.abs(rotation) < 0.01 ? undefined : Math.round(rotation * 100) / 100;
}

/** What turns and flips the layers in a node: its own transform on top of
 * what is `around` it. The API gives a layer's transform relative to the node
 * that holds it, a group included, though Figma's plugin docs skip groups. */
export const aroundChildren = (
  node: { relativeTransform?: number[][] },
  around: Matrix = IDENTITY,
): Matrix => multiply(around, matrixOf(node.relativeTransform));

/** Whether a transform leaves a layer as it is, neither turned nor flipped. */
export const isUpright = ([a, b, c, d]: Matrix): boolean =>
  degreesOf(a, b) === undefined && degreesOf(d, -c) === undefined;

/** Which of a layer's sides change places before its transform turns it, -1
 * for those that do: left and right, then top and bottom. */
export type Mirror = [across: 1 | -1, down: 1 | -1];

const UNMIRRORED: Mirror = [1, 1];

/** Said of a photo whose bare fill lands where Figma mirrors it. */
export const UNMIRRORED_PHOTO = "a mirrored photo imported unmirrored.";

/** The mirror in a transform. It can be read as either pair of sides, half a
 * turn apart. The reading nearer upright keeps words the right way up. */
const mirrorOf = (m: Matrix): Mirror => (!flips(m) ? UNMIRRORED : m[0] < -1e-6 ? [-1, 1] : [1, -1]);

/** How far a transform turns a layer on the canvas, once its mirror is out of
 * it, or undefined when it doesn't. */
export function turnOf(m: Matrix): number | undefined {
  const [across] = mirrorOf(m);
  return degreesOf(across * m[0], across * m[1]);
}

/** Rotation (degrees, renderer convention) and true unrotated size, read
 * from the relativeTransform the REST API exposes with geometry=paths, and
 * from what is `around` the layer when that is turned or flipped.
 * absoluteBoundingBox on a rotated node is the axis-aligned bounding box —
 * the wrong box — so rotated placement must come from here. */
export function transformOf(
  node: { relativeTransform?: number[][]; size?: { x: number; y: number } },
  around: Matrix = IDENTITY,
): { rotation: number | undefined; size: { x: number; y: number } | undefined } {
  const [a, b] = matrixOf(node.relativeTransform);
  return {
    rotation: isUpright(around) ? degreesOf(a, b) : turnOf(aroundChildren(node, around)),
    size: node.size,
  };
}

/** The mirror a layer lands with. Mirrored by itself in a level frame, or held
 * as drawn by a frame that is only mirrored, it lands without, as it always
 * has. */
export function mirrorIn(node: { relativeTransform?: number[][] }, around: Matrix): Mirror {
  const asDrawn = turnOf(around) === undefined && isUpright(matrixOf(node.relativeTransform));
  return isUpright(around) || asDrawn ? UNMIRRORED : mirrorOf(aroundChildren(node, around));
}

/** Where a text's words sit in their box, seen from behind. */
const OTHER_END: Record<string, string> = {
  LEFT: "RIGHT",
  JUSTIFIED: "RIGHT",
  RIGHT: "LEFT",
  TOP: "BOTTOM",
  BOTTOM: "TOP",
};

/** A layer with its corners, its gradients and the end its words sit at on the
 * sides its mirror puts them, because an element only gets the turn. */
export function withMirror<
  T extends Pick<FigmaNode, "rectangleCornerRadii" | "fills" | "strokes" | "style">,
>(node: T, [across, down]: Mirror): T {
  if (across > 0 && down > 0) return node;
  const [tl, tr, br, bl] = node.rectangleCornerRadii ?? [];
  const corners = across < 0 ? [tr, tl, bl, br] : [bl, br, tr, tl];
  const swapped = (paint: FigmaPaint): FigmaPaint => ({
    ...paint,
    gradientHandlePositions: paint.gradientHandlePositions?.map(({ x, y }) => ({
      x: across < 0 ? 1 - x : x,
      y: down < 0 ? 1 - y : y,
    })),
    // One that runs round its middle runs round it the other way.
    ...(paint.type === "GRADIENT_ANGULAR"
      ? {
          gradientStops: paint.gradientStops
            ?.map((stop) => ({ ...stop, position: 1 - stop.position }))
            .reverse(),
        }
      : {}),
  });
  // Figma's own ends are left and top.
  const { textAlignHorizontal: side = "LEFT", textAlignVertical: end = "TOP" } = node.style ?? {};
  const ends =
    across < 0
      ? { textAlignHorizontal: OTHER_END[side] ?? side }
      : { textAlignVertical: OTHER_END[end] ?? end };
  return {
    ...node,
    ...(node.rectangleCornerRadii ? { rectangleCornerRadii: corners } : {}),
    ...(node.style ? { style: { ...node.style, ...ends } } : {}),
    fills: node.fills?.map(swapped),
    strokes: node.strokes?.map(swapped),
  };
}

/** A node is a LEAF for import when its artwork can't be reconstructed from
 * properties — it must ship as a raster. Otherwise descend. Used by both
 * walks so the field extraction and the background decomposition agree on
 * where a subtree flattens. */
export function isRasterLeaf(node: {
  type: string;
  effects?: Array<{ type: string; visible?: boolean }>;
  fillGeometry?: unknown[];
  /** Pruned trees (shipped to the client and back) carry presence only. */
  hasFillGeometry?: boolean;
  children?: Array<{ isMask?: boolean }>;
}): boolean {
  if (node.type === "BOOLEAN_OPERATION") return true;
  if ((node.effects ?? []).some((e) => e.type === "BACKGROUND_BLUR" && e.visible !== false)) {
    return true;
  }
  if ((node.children ?? []).some((c) => c.isMask)) return true;
  if (node.type === "VECTOR" && !(node.hasFillGeometry ?? (node.fillGeometry?.length ?? 0) > 0)) {
    return true;
  }
  return false;
}

/** How many lines a text layer holds, and how tall they stand in whole line
 * boxes, even where Figma trims the layer to its capitals. */
export interface TextLines {
  count: number;
  /** At Figma's line height. */
  height: number;
  /** At the line height a text field keeps (lineHeightOf). */
  drawn: number;
  /** Some of them broke by themselves, at the layer's width. */
  wrapped?: boolean;
  /** A text field would stand these lines another way (linesDiffer). */
  unsure?: boolean;
}

/** The line height a text field keeps, in hundredths of its size. A
 * pixel-authored line height wins; the percent form is what Figma sends only
 * for percent-authored values (and omits on Auto). */
const lineHeightOf = (style: NonNullable<PredicateNode["style"]>): number | undefined =>
  style.lineHeightPx && style.fontSize
    ? Math.round((style.lineHeightPx / style.fontSize) * 100) / 100
    : style.lineHeightPercentFontSize
      ? style.lineHeightPercentFontSize / 100
      : undefined;

/** Turned on the canvas, by itself or with a frame around it, which only shows
 * in a bounding box larger than the layer. */
function turnedOnCanvas(node: PredicateNode): boolean {
  const { rotation, size } = transformOf(node);
  const box = node.absoluteBoundingBox;
  const grown =
    !!size && !!box && Math.max(Math.abs(size.x - box.width), Math.abs(size.y - box.height)) > 1;
  return rotation !== undefined || grown;
}

/** How wide and tall a layer is itself. A turned one's bounding box is the
 * axis-aligned one and lies about both, so its true size counts there. */
function ownSize(node: PredicateNode): { width: number; height: number } {
  const { width = 0, height = 0 } = node.absoluteBoundingBox ?? {};
  return node.size && turnedOnCanvas(node)
    ? { width: node.size.x, height: node.size.y }
    : { width, height };
}

function linesOf(node: PredicateNode): TextLines {
  const style = node.style ?? {};
  const fontSize = style.fontSize ?? 16;
  const lineHeightPx =
    style.lineHeightPx ??
    (style.lineHeightPercentFontSize
      ? (style.lineHeightPercentFontSize / 100) * fontSize
      : fontSize * 1.2);
  const contentHeight = ownSize(node).height;
  // A cap-trimmed box is (lines - 1) line heights plus one cap height.
  const count = Math.max(
    1,
    style.leadingTrim === "CAP_HEIGHT"
      ? Math.floor(contentHeight / lineHeightPx) + 1
      : Math.round(contentHeight / lineHeightPx),
  );
  const drawn = lineHeightOf(style);
  return {
    count,
    height: count * lineHeightPx,
    drawn: count * (drawn ? drawn * fontSize : lineHeightPx),
  };
}

/** What changes how much room a run of text takes. */
const RUN_METRICS = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "italic",
  "letterSpacing",
  "lineHeightPx",
  "paragraphIndent",
  "paragraphSpacing",
  "textCase",
] as const;

type RunStyle = Pick<NonNullable<FigmaNode["style"]>, (typeof RUN_METRICS)[number]>;

/** Whether a text field would stand a layer's lines another way than Figma,
 * so the size of the layer says nothing of the size of its plate. */
function linesDiffer(text: PredicateNode, count: number, breaks: number): boolean {
  const style = text.style ?? {};
  // A field sets its copy in one style, without small capitals, bullets or
  // indents, and breaks a line only where it runs out of room or a paragraph
  // ends.
  const mixed = [...new Set(text.characterStyleOverrides)].some((id) => {
    const run = text.styleOverrideTable?.[id];
    if (!run) return id !== 0;
    return RUN_METRICS.some((key) => run[key] !== undefined && run[key] !== style[key]);
  });
  if (mixed || style.textCase?.startsWith("SMALL_CAPS")) return true;
  if (style.paragraphIndent || text.lineTypes?.some((type) => type !== "NONE")) return true;
  if (text.characters?.includes("\u{2028}")) return true;
  if (breaks > 1 && (style.paragraphSpacing ?? 0) > 0) return true;
  // A layer at its smallest can be larger than its words, and one at its
  // tallest may have cut some off.
  const { width, height } = ownSize(text);
  const at = (side: number, limit?: number) => limit !== undefined && Math.abs(side - limit) < 1;
  const hugs = style.textAutoResize === "WIDTH_AND_HEIGHT";
  if (hugs && at(width, text.minWidth)) return true;
  if (at(height, text.minHeight) || at(height, text.maxHeight)) return true;
  // A layer that hugs its words wraps, and cuts them off, only at its widest.
  // One of any other height than its lines take was given that height.
  const wraps = !hugs || at(width, text.maxWidth);
  if (wraps ? count < breaks : count !== breaks) return true;
  // At its limit, it may have cut lines off.
  return wraps && count >= (style.maxLines ?? Infinity);
}

/** A text's lines, as a pruned tree kept them or counted from the layer.
 * Undefined when nothing says how many there are: a tree pruned before it
 * kept them, or a line height of 0. */
export function textLines(text: PredicateNode): TextLines | undefined {
  if (text.lines || text.characters === undefined) return text.lines;
  const lines = linesOf(text);
  if (!Number.isFinite(lines.height)) return undefined;
  const breaks = text.characters.split("\n").length;
  if (linesDiffer(text, lines.count, breaks)) return { ...lines, unsure: true };
  return lines.count > breaks ? { ...lines, wrapped: true } : lines;
}

/** Structural node shape the shared walk/decompose predicates read —
 * satisfied by FigmaNode, figmaLayers' LayerNode, and pruned trees alike. */
export interface PredicateNode extends SizeLimits {
  type: string;
  visible?: boolean;
  opacity?: number;
  isMask?: boolean;
  effects?: Array<{ type: string; visible?: boolean }>;
  fillGeometry?: unknown[];
  hasFillGeometry?: boolean;
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  /** Per-side stroke weights, when the sides differ. */
  individualStrokeWeights?: { top: number; right: number; bottom: number; left: number };
  fills?: FigmaPaint[];
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  relativeTransform?: number[][];
  size?: { x: number; y: number };
  /** Text only: the copy, and how the layer resizes, trims and sets its
   * lines, as FigmaNode has them. Pruned trees keep the first two of the
   * style, and `lines` in place of the rest. */
  characters?: string;
  characterStyleOverrides?: number[];
  styleOverrideTable?: Record<string, RunStyle>;
  lineTypes?: string[];
  style?: RunStyle & {
    textAutoResize?: string;
    maxLines?: number;
    lineHeightPercentFontSize?: number;
    leadingTrim?: string;
  };
  lines?: TextLines;
  /** Auto layout: how wide the box sizes itself (hugsWidth), and the room it
   * leaves beside what it holds. */
  layoutMode?: string;
  primaryAxisSizingMode?: string;
  counterAxisSizingMode?: string;
  layoutSizingHorizontal?: string;
  paddingLeft?: number;
  paddingRight?: number;
  children?: PredicateNode[];
}

const VECTOR_LEAF_TYPES = new Set([
  "VECTOR",
  "BOOLEAN_OPERATION",
  "STAR",
  "LINE",
  "ELLIPSE",
  "RECTANGLE",
  "REGULAR_POLYGON",
  "POLYGON",
]);
const VECTOR_CONTAINER_TYPES = new Set(["GROUP", "FRAME", "COMPONENT", "INSTANCE"]);

/** Pure vector artwork: a subtree of shapes/vectors (containers included)
 * holding no text and no image fills. Such a subtree — a logo, an icon — is
 * one visual object to a designer, so the walk lifts it WHOLE as a single
 * static image (Figma's own render, masks and all) instead of leaving it
 * baked into the background plate. */
export function isVectorArtwork(node: PredicateNode): boolean {
  if (node.visible === false) return false;
  if ((node.fills ?? []).some((f) => f.type === "IMAGE" && f.visible !== false)) return false;
  if (VECTOR_LEAF_TYPES.has(node.type)) return true;
  if (!VECTOR_CONTAINER_TYPES.has(node.type)) return false;
  const kids = (node.children ?? []).filter((c) => c.visible !== false);
  return kids.length > 0 && kids.every(isVectorArtwork);
}

/** At least one true vector under this node — pure-primitive subtrees stay
 * with the shape branch / the plate; only genuinely vector artwork (which
 * shape fields cannot reconstruct) earns the whole-object lift. */
export function subtreeHasVector(node: PredicateNode): boolean {
  if (node.visible === false) return false;
  if (node.type === "VECTOR" || node.type === "BOOLEAN_OPERATION") return true;
  return (node.children ?? []).some(subtreeHasVector);
}

/** True when a stroke weighs the same on every side: a shape field's
 * stroke is one border all round, so a bottom rule stays a render. */
export const uniformStroke = (node: {
  individualStrokeWeights?: { top: number; right: number; bottom: number; left: number };
}): boolean => {
  const w = node.individualStrokeWeights;
  return !w || (w.top === w.right && w.right === w.bottom && w.bottom === w.left);
};

/** A container whose own backdrop can lift off the background's render. */
const isBackdropHolder = (node: PredicateNode): boolean =>
  (node.type === "FRAME" || node.type === "COMPONENT" || node.type === "INSTANCE") &&
  !isRasterLeaf(node);

/** The single representable fill of a container (FRAME/COMPONENT/INSTANCE)
 * whose own backdrop can lift as a SHAPE field — a pill, a card, a color
 * block — while its children keep lifting as their own fields. Undefined
 * when the container's paint needs more than a shape field can carry
 * (strokes, effects, multiple fills, image fills). */
export function shapeContainerFill(node: PredicateNode): FigmaPaint | undefined {
  if (!isBackdropHolder(node)) return undefined;
  // One solid stroke rides as the shape's stroke and carried effects as its
  // effects (brand-system Phase 4); anything richer keeps the exact render.
  const strokes = (node.strokes ?? []).filter((s) => s.visible !== false);
  if (strokes.length > 1 || (strokes[0] && strokes[0].type !== "SOLID")) return undefined;
  if (strokes.length && !uniformStroke(node)) return undefined;
  if (!effectsRepresentable(node)) return undefined;
  const fills = (node.fills ?? []).filter((f) => f.visible !== false);
  if (fills.length !== 1) return undefined;
  const fill = fills[0];
  if (fill.type === "SOLID" && fill.color) return fill;
  if (
    (fill.type === "GRADIENT_LINEAR" || fill.type === "GRADIENT_RADIAL") &&
    fill.gradientStops?.length
  ) {
    return fill;
  }
  return undefined;
}

/** The outline a container draws: its one solid stroke, the same weight on
 * every side. Undefined when it draws none (no width or no opacity), and
 * when the stroke is more than one border can carry. */
function outlineOf(node: PredicateNode): FigmaPaint | undefined {
  const strokes = (node.strokes ?? []).filter((s) => s.visible !== false);
  const stroke = strokes.length === 1 && strokes[0].type === "SOLID" ? strokes[0] : undefined;
  if (!stroke?.color || !uniformStroke(node)) return undefined;
  const paints = (node.strokeWeight ?? 1) > 0 && (stroke.opacity ?? 1) * (stroke.color.a ?? 1) > 0;
  return paints ? stroke : undefined;
}

/** Whether a frame is as wide as its content: a hug-width row or column. */
export const hugsWidth = (
  node: Pick<
    PredicateNode,
    "layoutMode" | "layoutSizingHorizontal" | "primaryAxisSizingMode" | "counterAxisSizingMode"
  >,
): boolean =>
  node.layoutSizingHorizontal
    ? node.layoutSizingHorizontal === "HUG"
    : node.layoutMode === "HORIZONTAL"
      ? node.primaryAxisSizingMode !== "FIXED"
      : node.layoutMode === "VERTICAL" && node.counterAxisSizingMode !== "FIXED";

/** True when a plate would draw this outlined box as it stands and size it as
 * Figma does. One line of text sets its plate's width, whatever a member
 * types, so the box has to hug its width, and the text layer has to be as
 * wide as its words too: a stretched one fills a box wider than they are,
 * which the boxes alone can't show. A height the box was given doesn't
 * matter: the paddings above and below hold it. A plate also keeps its text
 * in the middle. A layer turned inside its box, or with an effect of its own,
 * isn't a plate's text either. */
function plateFits(node: PredicateNode, text: PredicateNode): boolean {
  if (!hugsWidth(node) || text.style?.textAutoResize !== "WIDTH_AND_HEIGHT") return false;
  if (transformOf(text).rotation !== undefined) return false;
  if ((text.effects ?? []).some((e) => e.visible !== false)) return false;
  const box = node.absoluteBoundingBox;
  const inner = text.absoluteBoundingBox;
  if (!box || !inner) return false;
  const offX = box.x + box.width / 2 - (inner.x + inner.width / 2);
  const offY = box.y + box.height / 2 - (inner.y + inner.height / 2);
  return (
    Math.max(Math.abs(offX), Math.abs(offY)) <= 1 &&
    inner.width <= box.width + 1 &&
    inner.height <= box.height + 1
  );
}

/** A plate's padding on each side, from the gap on the left of its words. One
 * line sets the plate's width. Several wrap inside it, so what rounding takes
 * from them would send the longest to a new line. Hundredths don't subtract
 * exactly, and where they leave the words a hair less than their layer, one
 * goes back. */
function plateInset(gap: number, oneLine: boolean, boxWidth: number, layerWidth: number): number {
  if (oneLine) return Math.max(0, Math.round(gap));
  const inset = Math.max(0, Math.floor(gap * 100) / 100);
  const short = px(layerWidth) - (px(boxWidth) - 2 * inset);
  return inset % 1 && short > 0 && short < 0.01 ? px(inset - 0.01) : inset;
}

type Box = NonNullable<PredicateNode["absoluteBoundingBox"]>;

/** A layer's box in the node that holds it, from before anything turns them.
 * Undefined for a layer turned or flipped in there, and for one whose place
 * the tree doesn't give. */
function boxInParent(node: PredicateNode): Box | undefined {
  const { relativeTransform: m, size } = node;
  if (!m || !size || !isUpright(matrixOf(m))) return undefined;
  return { x: m[0][2], y: m[1][2], width: size.x, height: size.y };
}

/** Whether a filled box is a pill: it hugs its words, or a plate comes out at
 * the size Figma drew it. The plate is worked out here the way the walk pads
 * it and the renderer draws it. One line is as wide as its words with the gap
 * on their left on both sides. Several lines keep the box's width, and have
 * to break inside those gaps where they broke in Figma. Either way the plate
 * is as tall as its lines and the room their layer leaves in the box. */
function plateKeepsSize(node: PredicateNode, text: PredicateNode): boolean {
  // Text that lands on its own doesn't take its box's opacity, so a faded box
  // stays whole at whatever size.
  if ((node.opacity ?? 1) < 1) return true;
  // Nothing says how its lines stand, as in an import from when every filled
  // box was a pill.
  const lines = textLines(text);
  if (!lines) return true;
  // A plate can't turn its words, so turned ones land on their own. Mirrored
  // ones read as turned half round, and in a level box would land upside down.
  if (transformOf(text).rotation !== undefined) return mirrored(text);
  // On the canvas a turned box and its text only have the boxes round them, so
  // here the two are compared as they lie in the box itself. Where the tree
  // doesn't say how that is, the box stays whole.
  const turned = turnedOnCanvas(node);
  const box = turned ? { x: 0, y: 0, ...ownSize(node) } : node.absoluteBoundingBox;
  const inner = turned ? boxInParent(text) : text.absoluteBoundingBox;
  if (!box || !inner) return turned;
  const near = (a: number, b: number) => Math.abs(a - b) <= 2;
  const oneLine = lines.count === 1;
  // A layer says how long its line is only when it hugs it, and how many
  // lines it holds only when it is as tall as they are. Without that, a box
  // and a text are the ones sure to land right.
  const { textAutoResize, leadingTrim } = text.style ?? {};
  const hugged = textAutoResize === "WIDTH_AND_HEIGHT";
  if (!hugged && (oneLine || textAutoResize !== "HEIGHT")) return false;
  // One held wider or narrower than its words by a limit doesn't hug them.
  const padding = (node.paddingLeft ?? 0) + (node.paddingRight ?? 0);
  if (hugsWidth(node) && near(box.width, inner.width + padding)) return true;
  if (lines.unsure) return false;
  // The walk grows a trimmed layer back to its whole lines.
  const layerHeight = leadingTrim === "CAP_HEIGHT" ? lines.height : inner.height;
  if (!near(lines.drawn + Math.max(0, box.height - layerHeight), box.height)) return false;
  // The room the plate has beyond its layer. Figma rounds a layer that hugs
  // its line up to a whole pixel, so the plate can come out a pixel narrower
  // than this says.
  const inset = plateInset(inner.x - box.x, oneLine, box.width, inner.width);
  const spare = box.width - 2 * inset - inner.width;
  if (oneLine) return spare >= -2 && spare <= 1;
  // With less room than their layer, lines break again. With more, those that
  // wrapped by themselves can join up.
  return spare > -0.01 && (!lines.wrapped || spare < 0.05);
}

const isStroked = (node: PredicateNode): boolean =>
  (node.strokes ?? []).some((s) => s.visible !== false);

/** The text of a container with the looks of a pill, whatever its size. */
function plateText(node: PredicateNode): PredicateNode | undefined {
  // A plate has no effects of its own: a container with one keeps the
  // shape-plus-text split, so the effect survives.
  if ((node.effects ?? []).some((e) => e.visible !== false)) return undefined;
  const filled = (node.fills ?? []).some((f) => f.visible !== false);
  if (filled) {
    if (shapeContainerFill(node)?.type !== "SOLID") return undefined;
  } else if (!isBackdropHolder(node) || !outlineOf(node)) {
    return undefined;
  }
  const r = cornerRadiusOf(node);
  if (r && !(r.tl === r.tr && r.tr === r.br && r.br === r.bl)) return undefined;
  const kids = (node.children ?? []).filter((c) => c.visible !== false);
  if (kids.length !== 1 || kids[0].type !== "TEXT") return undefined;
  return kids[0].absoluteBoundingBox ? kids[0] : undefined;
}

/** A pill: a container whose backdrop is one SOLID fill, an outline, or
 * both, whose radius is uniform, and whose ONLY visible child is a single
 * boxed TEXT node. The walk fuses it into ONE plated text field — and
 * liftDescends answers false for it, because the text lives inside that
 * field, not on the background. The two MUST agree, or the text paints
 * twice. Anything richer (two children, icon + text, a gradient backdrop,
 * per-corner radii, a stroke that isn't one even solid line) keeps the
 * shape-plus-text split, and so does a box a plate would draw at another
 * size. */
export function pillContainer(node: PredicateNode): boolean {
  const text = plateText(node);
  // A stroked box is a form field, a button of a set width or a border round
  // a headline as often as a pill, so it fuses only when a plate would keep
  // its size whatever is typed. A filled one fuses when a plate keeps the
  // size it was drawn at.
  return !!text && (isStroked(node) ? plateFits(node, text) : plateKeepsSize(node, text));
}

/** A filled box that would be a pill at another size, so it lands as a box
 * and a text. */
export function splitsForSize(node: PredicateNode): boolean {
  const text = plateText(node);
  return !!text && !isStroked(node) && !plateKeepsSize(node, text);
}

/** Any visible image fill anywhere under this node — a photo about to
 * rasterize is the one thing an admin most needs to hear about, because a
 * baked photo can never become member-replaceable. */
export function subtreeHasImageFill(node: PredicateNode): boolean {
  if (node.visible === false) return false;
  if ((node.fills ?? []).some((f) => f.type === "IMAGE" && f.visible !== false)) return true;
  return (node.children ?? []).some(subtreeHasImageFill);
}

/** Whether a LIFTED container's children were walked into their own fields
 * (its own artwork being the bare image fill or a shape field) — versus the
 * whole subtree baking into one render. The field walk and the background
 * decomposition MUST answer this identically, mirroring the walk's branch
 * order: if the walk bakes the children but decompose still emits units for
 * them, every nested element paints twice. */
export function liftDescends(node: PredicateNode): boolean {
  const kids = (node.children ?? []).filter((c) => c.visible !== false);
  if (!kids.length) return false;
  if (isRasterLeaf(node)) return false;
  // Whole-object vector lift: children are inside the render.
  if (isVectorArtwork(node) && subtreeHasVector(node)) return false;
  // Image container whose artwork is the bare fill.
  if (
    (node.fills ?? []).some((f) => f.type === "IMAGE" && f.visible !== false && Boolean(f.imageRef))
  ) {
    return true;
  }
  // A fused pill: the container AND its text are one field — decompose must
  // not emit the child, or the text paints twice.
  if (pillContainer(node)) return false;
  // Container whose backdrop lifted as a shape field.
  return Boolean(shapeContainerFill(node));
}

/** Any visible TEXT anywhere under this node — used to tell the admin when a
 * flattened subtree swallows copy that will never become a field. */
export function subtreeHasText(node: {
  type: string;
  visible?: boolean;
  children?: Array<{ type: string; visible?: boolean; children?: unknown[] }>;
}): boolean {
  if (node.visible === false) return false;
  if (node.type === "TEXT") return true;
  return (node.children ?? []).some((c) =>
    subtreeHasText(c as Parameters<typeof subtreeHasText>[0]),
  );
}

export const ALIGN: Record<string, "left" | "center" | "right"> = {
  LEFT: "left",
  CENTER: "center",
  RIGHT: "right",
  JUSTIFIED: "left",
};

const VERTICAL_ALIGN: Record<string, "top" | "middle" | "bottom"> = {
  TOP: "top",
  CENTER: "middle",
  BOTTOM: "bottom",
};

/** Figma gradient handles (normalized to the box) → the CSS linear-gradient
 * angle convention (0deg points up, clockwise positive). Mirrors the client
 * math in src/lib/figma/overlayFields.ts. */
export function gradientAngleOf(
  handles: Array<{ x: number; y: number }> | undefined,
  width: number,
  height: number,
): number {
  const [h0, h1] = handles ?? [];
  const dx = ((h1?.x ?? 1) - (h0?.x ?? 0)) * width;
  const dy = ((h1?.y ?? 1) - (h0?.y ?? 0)) * height;
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360);
}

export interface ImportedGradient {
  angle: number;
  stops: Array<{ position: number; color: string }>;
  kind?: "radial";
  center?: { x: number; y: number };
  radius?: { x: number; y: number };
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** A linear or radial Figma gradient as a field gradient, or undefined for
 * the kinds a field can't draw (angular, diamond). A linear one lands on
 * `surface`, what the renderer will lay it over: the whole box when absent.
 * A radial's handles are its centre and the ends of its two radii,
 * normalized to the box; an ellipse tilted off the box's axes keeps its
 * radii but loses the tilt. */
export function gradientOf(
  fill: FigmaPaint,
  width: number,
  height: number,
  warn: (issue: string, severity?: "info" | "degraded") => void,
  surface: GradientSurface = {
    layer: { width, height },
    box: { x: 0, y: 0, width, height },
  },
): ImportedGradient | undefined {
  if (!fill.gradientStops?.length) return undefined;
  if (fill.type === "GRADIENT_LINEAR") {
    const moved = movedGradient(
      fill.gradientHandlePositions,
      fill.gradientStops,
      surface,
      mixColors,
    );
    return moved
      ? { angle: moved.angle, stops: moved.stops.map(cssStop) }
      : linearGradientOf(fill, width, height);
  }
  if (fill.type !== "GRADIENT_RADIAL") return undefined;
  const [h0, h1, h2] = fill.gradientHandlePositions ?? [];
  const c = h0 ?? { x: 0.5, y: 0.5 };
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const ax = h1 ? { x: (h1.x - c.x) * w, y: (h1.y - c.y) * h } : { x: w / 2, y: 0 };
  const ay = h2 ? { x: (h2.x - c.x) * w, y: (h2.y - c.y) * h } : { x: 0, y: h / 2 };
  if (Math.abs(ax.y) > 0.5 || Math.abs(ay.x) > 0.5) {
    warn("a rotated radial gradient imported upright.", "info");
  }
  return {
    angle: 0,
    stops: linearGradientOf(fill, width, height).stops,
    kind: "radial",
    center: { x: round3(c.x), y: round3(c.y) },
    radius: { x: round3(Math.hypot(ax.x, ax.y) / w), y: round3(Math.hypot(ay.x, ay.y) / h) },
  };
}

type PaintStop = NonNullable<FigmaPaint["gradientStops"]>[number];

const cssStop = ({ position, color }: PaintStop) => ({ position, color: toCssColor(color) });

const mixColors = (from: PaintStop["color"], to: PaintStop["color"], share: number) => {
  const part = (a: number, b: number) => a + (b - a) * share;
  return {
    r: part(from.r, to.r),
    g: part(from.g, to.g),
    b: part(from.b, to.b),
    a: part(from.a ?? 1, to.a ?? 1),
  };
};

/** A gradient's stops as they are, at the angle of its first two handles. */
const linearGradientOf = (
  fill: FigmaPaint,
  width: number,
  height: number,
): { angle: number; stops: Array<{ position: number; color: string }> } => ({
  angle: gradientAngleOf(fill.gradientHandlePositions, width, height),
  stops: (fill.gradientStops ?? []).map(cssStop),
});

/** What the renderer lays a shape's gradient over. A box's starts inside its
 * border, which a browser rounds down to whole px. A star's runs across its
 * points (STAR_POINTS in SchemaRenderer.tsx), which stop short of the layer
 * on every side but the top. */
function shapeSurface(
  shape: NonNullable<SuggestedField["shape"]>,
  { width, height }: { width: number; height: number },
  stroke: Pick<SuggestedField, "strokeColor" | "strokeWidthPx" | "strokeAlign">,
): GradientSurface {
  const layer = { width, height };
  if (shape === "star") {
    return {
      layer,
      box: { x: width * 0.024472, y: 0, width: width * 0.951057, height: height * 0.904508 },
      svg: true,
    };
  }
  if (shape !== "rect") return { layer, box: { x: 0, y: 0, ...layer }, svg: true };
  const inside = stroke.strokeColor && !stroke.strokeAlign;
  const border = inside ? Math.max(1, Math.floor(stroke.strokeWidthPx ?? 1)) : 0;
  return {
    layer,
    box: { x: border, y: border, width: width - border * 2, height: height - border * 2 },
  };
}

/** What the renderer lays a text's gradient over: its lines, as wide as the
 * layer where the text can wrap, else as wide as its words. They lie where
 * Figma has them in the layer, so the letters keep their colors wherever the
 * field puts them. */
function textSurface(
  node: FigmaNode,
  layer: { width: number; height: number },
  lines: TextLines,
  isMultiline: boolean,
  isTurned: boolean,
): GradientSurface {
  const { fontSize = 16, leadingTrim, textAutoResize, ...style } = node.style ?? {};
  // Figma doesn't send how much of a larger layer its words take. What they
  // paint says it to a few px, unless a turn or an effect spreads that.
  const spread = isTurned || visibleEffects(node).length > 0;
  const ink = spread ? undefined : node.absoluteRenderBounds;
  const outer = node.absoluteBoundingBox;

  // One line's letters are 0.5 to 1.2 of the size tall, from small ones alone
  // to accents over capitals with tails below. Each more adds a line.
  const hugsHeight = textAutoResize === "HEIGHT" || textAutoResize === "WIDTH_AND_HEIGHT";
  const count =
    ink && !hugsHeight
      ? Math.max(1, Math.round((ink.height - fontSize * 0.85) / (lines.height / lines.count)) + 1)
      : lines.count;
  const height = (lines.drawn / lines.count) * count;
  // A cap-trimmed layer stops short of its lines above and below alike.
  const trim = leadingTrim === "CAP_HEIGHT" ? Math.max(0, lines.height - layer.height) : 0;
  const spare = layer.height + trim - height;
  const above = { CENTER: spare / 2, BOTTOM: spare }[style.textAlignVertical ?? ""] ?? 0;

  let left = 0;
  let right = 0;
  if (ink && outer && !isMultiline && textAutoResize !== "WIDTH_AND_HEIGHT") {
    const align = ALIGN[style.textAlignHorizontal ?? ""] ?? "left";
    left = ink.x - outer.x;
    right = outer.width - left - ink.width;
    if (align === "center") left = right = Math.min(left, right);
    else if (align === "left") left = 0;
    else right = 0;
  }
  return {
    layer,
    box: { x: left, y: above - trim / 2, width: layer.width - left - right, height },
  };
}

export function slug(name: string, taken: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "field";
  let key = base;
  let n = 2;
  while (taken.has(key)) key = `${base}_${n++}`;
  taken.add(key);
  return key;
}

/** Canvas px kept to two decimals: Figma places layers on half pixels (a
 * 110px card centred in a 1021px frame), and rounding them shifts edges a
 * pixel off the design. */
export const px = (v: number) => Math.round(v * 100) / 100;

interface Placement {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  anchor?: "topLeft" | "center";
}

/** A box on the canvas as a field's place. */
const boxIn = (box: Box, frame: { x: number; y: number }): Placement => ({
  x: px(box.x - frame.x),
  y: px(box.y - frame.y),
  width: px(box.width),
  height: px(box.height),
});

/** Field placement from the node's geometry and how far it is turned on the
 * canvas. Unrotated nodes keep the exact behavior that shipped (rounded AABB,
 * top-left anchored). A rotated node lands center-anchored at the AABB center
 * with its TRUE size — the AABB is the axis-aligned box around the rotated
 * artwork, wrong on both counts. */
function placementOf(
  node: FigmaNode,
  frame: { x: number; y: number },
  rotation: number | undefined,
): Placement | null {
  const { absoluteBoundingBox: box, size } = node;
  if (!box) return null;
  if (rotation === undefined || !size) return boxIn(box, frame);
  return {
    x: px(box.x - frame.x + box.width / 2),
    y: px(box.y - frame.y + box.height / 2),
    width: px(size.x),
    height: px(size.y),
    rotation,
    anchor: "center",
  };
}

/** A layer as Figma's own picture of it, for one in a turned frame that can't
 * be turned as an element. The picture has the turn in its pixels already,
 * with any flip, fade, rounded corners and effects, and it is as large as what
 * the layer paints. It has nothing behind it for a background blur to blur. */
function pictureOf(
  node: FigmaNode,
  frame: { x: number; y: number },
  taken: Set<string>,
  warn: (issue: string) => void,
): SuggestedField {
  if (visibleEffects(node).some((e) => e.type === "BACKGROUND_BLUR")) {
    warn("background blur isn't reproduced on this layer.");
  }
  return {
    id: crypto.randomUUID(),
    label: node.name,
    fieldKey: slug(node.name, taken),
    type: "image",
    sourceNodeId: node.id,
    ...boxIn(node.absoluteRenderBounds ?? node.absoluteBoundingBox!, frame),
    objectFit: "cover",
    static: true,
  };
}

const visibleFills = (node: FigmaNode): FigmaPaint[] =>
  (node.fills ?? []).filter((f) => f.visible !== false);

/** Opacity the field stores when the node, fill, and fill color alphas are
 * folded into one channel (shape fills — colorHex carries no alpha). */
function foldedOpacity(node: FigmaNode, fill?: FigmaPaint): number | undefined {
  const v = (node.opacity ?? 1) * (fill?.opacity ?? 1) * (fill?.color?.a ?? 1);
  return v < 1 ? Math.round(v * 100) : undefined;
}

/** The opacities of a pill, each where it was drawn: the container's own is
 * the element's, and the text layer's stays in the ink, because on the
 * element it would fade the plate as well. Ink that isn't one solid color
 * has no alpha to keep it in, so there the two fold together. */
function pillOpacity(
  node: FigmaNode,
  text: FigmaNode,
  field: SuggestedField,
): Pick<SuggestedField, "colorHex" | "opacity"> {
  const ink = visibleFills(text)[0];
  if (ink?.type === "SOLID" && ink.color) {
    return {
      colorHex: toHexAlpha(ink.color, (text.opacity ?? 1) * (ink.opacity ?? 1)),
      opacity: opacityOf(node),
    };
  }
  return {
    colorHex: field.colorHex,
    opacity: opacityOf({ ...node, opacity: (node.opacity ?? 1) * (text.opacity ?? 1) }),
  };
}

/** Which shape primitive a node maps to, or undefined when the renderer has
 * no matching primitive (leave it in the plate — the node render is exact).
 * A polygon or a star is polygonOf's to answer. */
function shapeKindOf(node: FigmaNode): "rect" | "ellipse" | undefined {
  switch (node.type) {
    case "RECTANGLE":
      return "rect";
    case "ELLIPSE": {
      const arc = node.arcData;
      const full =
        !arc ||
        (Math.abs(arc.endingAngle - arc.startingAngle) >= Math.PI * 2 - 0.01 &&
          arc.innerRadius <= 0);
      return full ? "ellipse" : undefined;
    }
    case "LINE":
      return "rect"; // a line is a thin rect (ShapeKind has no "line")
    default:
      return undefined;
  }
}

/** A whole circle as the rounded corners of the square around it. */
function circleCorners(node: FigmaNode): SuggestedField["cornerRadius"] {
  const { x, y } = node.size ?? { x: 0, y: 0 };
  if (shapeKindOf(node) !== "ellipse" || !x || Math.abs(x - y) > 0.5) return undefined;
  return { tl: x / 2, tr: x / 2, br: x / 2, bl: x / 2 };
}

/** How deep a new star is cut in Figma: its inner radius over its outer one.
 * The renderer's star is cut the same. */
const STAR_CUT = 0.382;

/** A polygon or a star as the shape the renderer has for it, a triangle or a
 * five-pointed star, and where that goes. Figma sends no corner count and no
 * inner radius, so both are read off the layer's outline. Undefined for any
 * other, a rounded one included: Figma's own render of it is exact.
 *
 * Both shapes look the same from either side, so a flipped one needs no flip:
 * it is turned to where its tip points, by `onCanvas`, everything that turns
 * and flips the layer. */
function polygonOf(
  node: FigmaNode,
  frame: { x: number; y: number },
  onCanvas: Matrix,
): { shape: "triangle" | "star"; place: Placement } | undefined {
  const layer = node.absoluteBoundingBox;
  if (!layer || (node.type !== "REGULAR_POLYGON" && node.type !== "STAR")) return undefined;
  const corners = cornersOf(node);
  if (!corners) return undefined;
  const size = node.size ?? { x: layer.width, y: layer.height };
  const [, , c, d] = onCanvas;
  const gradient = visibleFills(node).some((f) => f.type !== "SOLID");

  // The star has the margins Figma leaves around one, so its box is the
  // layer's. The triangle fills its box, and Figma's stops short of the
  // layer's sides and its bottom, so its box is the outline's.
  let box = { top: 0, width: size.x, height: size.y };
  if (node.type === "STAR") {
    const reach = corners.map((p) => Math.hypot(p.x / size.x - 0.5, p.y / size.y - 0.5));
    const cut = Math.min(...reach) / Math.max(...reach);
    if (corners.length !== 10 || Math.abs(cut - STAR_CUT) > 0.01) return undefined;
    // A gradient would have to flip.
    if (gradient && flips(onCanvas)) return undefined;
  } else {
    // A gradient runs over the layer's box, more than the triangle's own.
    if (corners.length !== 3 || gradient) return undefined;
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    const top = Math.min(...ys);
    box = {
      top,
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - top,
    };
  }

  // From the middle of the layer to the middle of the shape, turned with it.
  const down = box.top + box.height / 2 - size.y / 2;
  const x = layer.x - frame.x + layer.width / 2 + c * down;
  const y = layer.y - frame.y + layer.height / 2 + d * down;
  const turn = Math.round(Math.atan2(-c, d) * (180 / Math.PI) * 100) / 100;
  const place: Placement = { x: px(x), y: px(y), width: px(box.width), height: px(box.height) };
  return {
    shape: node.type === "STAR" ? "star" : "triangle",
    place: turn
      ? { ...place, rotation: turn === -180 ? 180 : turn, anchor: "center" }
      : { ...place, x: px(x - box.width / 2), y: px(y - box.height / 2) },
  };
}

/** The box a LINE paints. Its own box is its path, with no height, and all of
 * the stroke is on one side of that: above it as the layer is turned or
 * flipped by everything around it, though Figma calls it centered.
 *
 * A level or an upright one lands with no turn. Turned by the renderer it would
 * blur, because a browser puts a box on whole pixels before it turns it, and
 * that is up to half a pixel off. */
function lineBoxOf(node: FigmaNode, path: Placement, [, , downX, downY]: Matrix): Placement {
  const weight = Math.max(1, px(node.strokeWeight ?? 1));
  const { rotation, width: length } = path;
  const x = path.x + (rotation === undefined ? length / 2 : 0) - (weight / 2) * downX;
  const y = path.y - (weight / 2) * downY;
  if (rotation !== undefined && rotation % 90 !== 0) {
    return { ...path, x: px(x), y: px(y), height: weight };
  }
  const upright = Math.abs(downX) > Math.abs(downY);
  const [width, height] = upright ? [weight, length] : [length, weight];
  return { x: px(x - width / 2), y: px(y - height / 2), width, height };
}

/** A node's one visible solid stroke as shape-field stroke properties, or
 * none. The stroke keeps its alignment (strokeAlign) and its alpha (8-digit
 * hex), so the box stays the node's own. */
function strokePropsOf(
  node: FigmaNode,
  warn: (issue: string, severity?: "info" | "degraded") => void,
): Pick<SuggestedField, "strokeColor" | "strokeWidthPx" | "strokeAlign"> {
  const strokes = (node.strokes ?? []).filter((s) => s.visible !== false);
  const stroke = strokes.length === 1 && strokes[0].type === "SOLID" ? strokes[0] : undefined;
  const weight = node.strokeWeight ?? 1;
  if (!stroke?.color || weight <= 0) return {};
  if (node.strokeDashes?.length) warn("dashed border approximated as solid.", "info");
  const align =
    node.strokeAlign === "OUTSIDE"
      ? "outside"
      : node.strokeAlign === "CENTER"
        ? "center"
        : undefined;
  return {
    strokeColor: toHexAlpha(stroke.color, stroke.opacity ?? 1),
    strokeWidthPx: Math.round(weight * 100) / 100,
    ...(align ? { strokeAlign: align } : {}),
  };
}

function textCaseContent(
  node: FigmaNode,
  warn: (issue: string, severity?: "info" | "degraded") => void,
): string | undefined {
  const chars = node.characters;
  if (chars === undefined) return undefined;
  switch (node.style?.textCase) {
    case "LOWER":
      return chars.toLowerCase();
    case "TITLE":
      return chars.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
    case "SMALL_CAPS":
    case "SMALL_CAPS_FORCED":
      warn("small caps aren't reproduced — imported as regular case.");
      return chars;
    default:
      return chars;
  }
}

/** The photo a mask group shows, when one image layer explains it: the
 * topmost image covers the whole mask, opaque, unrotated and plain, so
 * every layer under it is hidden. Its image ref and its image's rect inside
 * the mask's box; undefined otherwise (the group render stays). In a `turned`
 * group the two are compared where they sit in the group, because on the
 * canvas each only has the box round it. */
function maskedPhotoOf(
  mask: FigmaNode,
  layers: FigmaNode[],
  turned: boolean,
): { imageRef: string; rect: ImportedRect } | undefined {
  const top = layers[layers.length - 1];
  if (!top) return undefined;
  const [m, b] = [mask, top].map((n) => (turned ? boxInParent(n) : n.absoluteBoundingBox));
  if (!m || !b || m.width <= 0 || m.height <= 0) return undefined;
  if (transformOf(top).rotation !== undefined || transformOf(mask).rotation !== undefined) {
    return undefined;
  }
  if ((top.opacity ?? 1) < 1 || (top.effects ?? []).some((e) => e.visible !== false))
    return undefined;
  if (top.children?.length) return undefined;
  const fills = visibleFills(top);
  const fill = fills[0];
  if (fills.length !== 1 || fill.type !== "IMAGE" || !fill.imageRef || (fill.opacity ?? 1) < 1) {
    return undefined;
  }
  if (fill.blendMode && fill.blendMode !== "NORMAL") return undefined;
  const covers =
    b.x <= m.x + 0.5 &&
    b.y <= m.y + 0.5 &&
    b.x + b.width >= m.x + m.width - 0.5 &&
    b.y + b.height >= m.y + m.height - 0.5;
  if (!covers) return undefined;
  const crop = cropRectOf(fill);
  if (crop === null) return undefined;
  const inner = crop ?? { x: 0, y: 0, width: 1, height: 1 };
  // The layer's box in the mask's box, then the image's rect in the layer's.
  const lx = (b.x - m.x) / m.width;
  const ly = (b.y - m.y) / m.height;
  const lw = b.width / m.width;
  const lh = b.height / m.height;
  return {
    imageRef: fill.imageRef,
    rect: {
      x: r4(lx + inner.x * lw),
      y: r4(ly + inner.y * lh),
      width: r4(inner.width * lw),
      height: r4(inner.height * lh),
    },
  };
}

/** Make a node and what it holds into elements. `around` is everything that
 * turns and flips the node from outside, up to the page. */
export function walk(
  node: FigmaNode,
  frame: { x: number; y: number; width: number; height: number },
  out: SuggestedField[],
  warnings: ImportWarning[],
  taken: Set<string>,
  seenIds: Set<string>,
  around: Matrix = IDENTITY,
): void {
  if (node.visible === false) return;
  const warn = (issue: string, severity: "info" | "degraded" = "degraded") =>
    warnings.push({ layer: node.name, nodeId: node.id, issue, severity });
  if (seenIds.has(node.id)) {
    warn(`duplicate node id ${node.id} (component instance?) — skipped a copy.`, "info");
    return;
  }
  seenIds.add(node.id);
  const { rotation } = transformOf(node, around);
  const place = placementOf(node, frame, rotation);
  const inside = aroundChildren(node, around);
  const descend = () => {
    for (const child of node.children ?? []) {
      walk(child, frame, out, warnings, taken, seenIds, inside);
    }
  };
  // How far the layer is turned, when a frame around it has a part in that.
  const turn = isUpright(around) ? undefined : rotation;
  // An element has no mirror, so there a mirrored layer's looks change sides.
  const mirror = mirrorIn(node, around);
  // Figma's render of the layer has both in its pixels.
  const changed = turn !== undefined || mirror !== UNMIRRORED;
  node = withMirror(node, mirror);

  if (place && node.type === "TEXT") {
    const style = node.style ?? {};
    const lines = linesOf(node);
    const layer = { width: place.width, height: place.height };
    // The renderer places whole line boxes, so a cap-trimmed box grows back
    // to its lines: the trim is split evenly above the cap and below the
    // baseline (exact for faces whose ascent above the cap height equals
    // their descent, close for the rest). Text turned by itself keeps its box.
    if (
      style.leadingTrim === "CAP_HEIGHT" &&
      (place.rotation === undefined || turn !== undefined)
    ) {
      const trim = Math.max(0, lines.height - place.height);
      if (place.anchor !== "center") place.y = px(place.y - trim / 2);
      place.height = px(lines.height);
    }
    const isMultiline = (node.characters ?? "").includes("\n") || lines.count >= 2;
    const fill = visibleFills(node)[0];
    let colorHex: string | undefined;
    let textGradient: SuggestedField["textGradient"];
    if (fill?.type === "SOLID" && fill.color) {
      colorHex = toHex(fill.color);
    } else if (fill?.type === "IMAGE") {
      warn("an image fill on text can't be reproduced — imported with a solid ink.");
    } else if (fill?.type?.startsWith("GRADIENT") && fill.gradientStops?.length) {
      textGradient = gradientOf(
        fill,
        place.width,
        place.height,
        warn,
        textSurface(node, layer, lines, isMultiline, rotation !== undefined),
      );
      if (!textGradient) {
        textGradient = linearGradientOf(fill, place.width, place.height);
        warn(`${fill.type} on text approximated as a linear gradient.`, "info");
      }
    }
    if ((node.characterStyleOverrides ?? []).some((v) => v !== 0)) {
      warn("mixed text styling inside this layer was flattened to its base style.");
    }
    if (style.textDecoration && style.textDecoration !== "NONE") {
      warn(`${style.textDecoration.toLowerCase()} text decoration isn't reproduced.`, "info");
    }
    const content = textCaseContent(node, warn);
    out.push({
      id: crypto.randomUUID(),
      label: node.name,
      fieldKey: slug(node.name, taken),
      type: isMultiline ? "multiline" : "text",
      sourceNodeId: node.id,
      ...place,
      fontFamily: style.fontFamily,
      fontPostScriptName: style.fontPostScriptName,
      fontWeight: style.fontWeight,
      fontStyle: style.italic ? "italic" : undefined,
      fontSizePx: style.fontSize,
      colorHex,
      textGradient,
      align: ALIGN[style.textAlignHorizontal ?? ""] ?? "left",
      verticalAlign: VERTICAL_ALIGN[style.textAlignVertical ?? ""],
      uppercase: style.textCase === "UPPER" || undefined,
      letterSpacingPx: style.letterSpacing || undefined,
      lineHeight: lineHeightOf(style),
      placeholder: content?.slice(0, 80),
      // No textSizing: every element lands Fixed, and fixed text keeps its
      // designed size, as drawn. Shrinking it can only hurt: a browser
      // that wraps the copy one line more than Figma would shrink the
      // design's own type (brand-system Phase 4 measured it). Turning Fixed
      // off makes an imported text field shrink, so a member's longer copy
      // still stays in the box (fixedPatch in the builder).
      // colorHex carries no alpha, so a translucent ink folds its alpha (and
      // the paint's opacity) into the element opacity alongside the node's.
      opacity: fill?.type === "SOLID" ? foldedOpacity(node, fill) : opacityOf(node),
      effects: effectsOf(node, warn, { innerShadow: false, turn }),
      static: true,
      staticValue: content,
    });
    return;
  }

  const imageFill = visibleFills(node).find((f) => f.type === "IMAGE");
  if (
    place &&
    imageFill &&
    (node.type === "RECTANGLE" || node.type === "FRAME" || node.type === "ELLIPSE")
  ) {
    // The artwork can be the bare fill only when the fill is all the node
    // paints: a round node, a border, a second fill (a tint) or a
    // translucent or blended fill live in Figma's render and nowhere else.
    const plainFill =
      node.type !== "ELLIPSE" &&
      !(node.strokes ?? []).some((st) => st.visible !== false) &&
      visibleFills(node).length === 1 &&
      (imageFill.opacity ?? 1) >= 1 &&
      (!imageFill.blendMode || imageFill.blendMode === "NORMAL");
    // With a plain fill, effects ride as properties and a crop as imageRect,
    // so the artwork must be the bare fill: a render has the shadow baked
    // into its pixels (it would paint twice) and its crop can't follow a
    // member's replacement. Otherwise the render stays, effects included.
    const crop = plainFill ? cropRectOf(imageFill) : undefined;
    const descends = liftDescends(node);
    // A render of a layer in a turned frame has the turn in its pixels, so
    // only the bare fill can turn as an element. Where the fill isn't all
    // there is to the photo, or Figma mirrors it, the render stands as it is.
    if (changed && !descends) {
      const asDrawn =
        plainFill &&
        crop !== null &&
        !!imageFill.imageRef &&
        !imageFill.rotation &&
        !Object.values(imageFill.filters ?? {}).some(Boolean) &&
        !(node.children ?? []).some((c) => c.visible !== false) &&
        !flips(inside);
      if (!asDrawn) {
        out.push(pictureOf(node, frame, taken, warn));
        return;
      }
    }
    const effects = plainFill ? effectsOf(node, warn, { turn }) : undefined;
    const field: SuggestedField = {
      id: crypto.randomUUID(),
      label: node.name,
      fieldKey: slug(node.name, taken),
      type: "image",
      sourceNodeId: node.id,
      ...place,
      objectFit: "cover",
      opacity: opacityOf(node),
      cornerRadius: cornerRadiusOf(node),
      effects,
      static: true,
    };
    out.push(field);
    if (crop) field.imageRect = crop;
    if ((effects || crop || turn !== undefined) && !descends) {
      field.fillImageRef = visibleFills(node).find(
        (f) => f.type === "IMAGE" && f.imageRef,
      )?.imageRef;
      if (crop === null) warn("the image's crop is approximated as a centered cover fit.", "info");
    }
    // Descend into the container's children so nested content (a headline
    // inside a photo card) lifts as real fields instead of baking into the
    // image's pixels. The field's artwork must then be the bare image FILL —
    // a node render would include the lifted children twice. liftDescends is
    // the shared predicate: decompose skips an excluded container's children
    // exactly when this walk baked them.
    if (descends) {
      // The ref-bearing fill, which may not be the first image fill —
      // liftDescends guarantees one exists.
      field.fillImageRef = visibleFills(node).find(
        (f) => f.type === "IMAGE" && f.imageRef,
      )?.imageRef;
      // The artwork is the bare fill here whatever else the node paints, so
      // its crop rides along too.
      const fillCrop = cropRectOf(imageFill);
      if (fillCrop) field.imageRect = fillCrop;
      else if (fillCrop === null) {
        warn("the image's crop is approximated as a centered cover fit.", "info");
      }
      if (mirror !== UNMIRRORED) warn(UNMIRRORED_PHOTO);
      descend();
    }
    return;
  }

  const polygon = polygonOf(node, frame, inside);
  const shape = polygon?.shape ?? shapeKindOf(node);
  if (place && shape && !imageFill && effectsRepresentable(node)) {
    const strokes = (node.strokes ?? []).filter((s) => s.visible !== false);
    const isLine = node.type === "LINE";
    const at = isLine ? lineBoxOf(node, place, inside) : (polygon?.place ?? place);
    const base = {
      id: crypto.randomUUID(),
      label: node.name,
      sourceNodeId: node.id,
      static: true as const,
      // Inner shadows paint on rect shapes only.
      effects: effectsOf(node, warn, {
        innerShadow: shape === "rect" && !isLine,
        turn: isUpright(around) ? undefined : at.rotation,
      }),
    };
    if (isLine) {
      const stroke = strokes[0];
      if (stroke?.type === "SOLID" && stroke.color) {
        out.push({
          ...base,
          fieldKey: slug(node.name, taken),
          type: "shape",
          shape: "rect",
          ...at,
          colorHex: toHex(stroke.color),
          opacity: foldedOpacity(node, stroke),
        });
        return;
      }
    } else {
      const fills = visibleFills(node);
      const fill = fills[0];
      // Exactly one visible SOLID stroke lifts WITH the shape, keeping its
      // alignment and alpha.
      const solidStroke =
        strokes.length === 1 && strokes[0].type === "SOLID" && uniformStroke(node);
      if (fills.length === 1 && (!strokes.length || solidStroke) && !isRasterLeaf(node)) {
        const strokeProps = strokePropsOf(node, warn);
        if (fill.type === "SOLID" && fill.color) {
          out.push({
            ...base,
            fieldKey: slug(node.name, taken),
            type: "shape",
            shape,
            ...at,
            colorHex: toHex(fill.color),
            cornerRadius: cornerRadiusOf(node),
            opacity: foldedOpacity(node, fill),
            ...strokeProps,
          });
          return;
        }
        const gradient = gradientOf(
          fill,
          at.width,
          at.height,
          warn,
          shapeSurface(shape, at, strokeProps),
        );
        if (gradient) {
          out.push({
            ...base,
            fieldKey: slug(node.name, taken),
            type: "shape",
            shape,
            ...at,
            textGradient: gradient,
            cornerRadius: cornerRadiusOf(node),
            opacity: foldedOpacity(node, fill),
            ...strokeProps,
          });
          return;
        }
      }
    }
    // Strokes, effects, or exotic fills the field can't represent — leave
    // the node in the plate, where its own render is exact.
  }

  // Pure vector artwork — a logo, an icon group, a decorative mark — is one
  // visual object to a designer, so it lifts WHOLE. Rebuilt from its own
  // paths it becomes an icon field that recolours and stays sharp at any
  // size; art a path list can't hold exactly lifts as a single static image
  // (Figma's own render, masks and effects included), as before.
  if (place && !imageFill && isVectorArtwork(node) && subtreeHasVector(node)) {
    const art = effectsRepresentable(node) ? vectorOf(node, mirror) : null;
    if (art) {
      out.push({
        id: crypto.randomUUID(),
        label: node.name,
        fieldKey: slug(node.name, taken),
        type: "icon",
        sourceNodeId: node.id,
        ...place,
        vector: art.vector,
        colorHex: art.colorHex,
        textGradient: art.textGradient,
        opacity: opacityOf(node),
        effects: effectsOf(node, warn, { innerShadow: false, turn }),
        static: true,
      });
      return;
    }
    if (changed) {
      out.push(pictureOf(node, frame, taken, warn));
      return;
    }
    out.push({
      id: crypto.randomUUID(),
      label: node.name,
      fieldKey: slug(node.name, taken),
      type: "image",
      sourceNodeId: node.id,
      ...place,
      objectFit: "cover",
      opacity: opacityOf(node),
      static: true,
    });
    return;
  }

  // A container whose own backdrop is one representable fill — a pill, a
  // card, a color block. The backdrop lifts as a SHAPE field (recolorable,
  // movable) and the children keep lifting as their own fields on top.
  const containerFill = !imageFill && place ? shapeContainerFill(node) : undefined;
  // A pill — a filled or outlined container holding exactly one text — is
  // ONE object to a designer, so it fuses into ONE plated text field: the
  // text branch's own output wearing the container's box, fill (as the
  // plate), outline, radius, and insets (as the paddings). liftDescends
  // answers false for this pattern, so the background never paints the text
  // a second time.
  if (place && pillContainer(node)) {
    const child = (node.children ?? []).filter((c) => c.visible !== false)[0];
    // Its words say which way up a pill is, so one flipped by itself is read
    // the way that keeps them the right way up.
    const at = placementOf(node, frame, flips(inside) ? turnOf(inside) : rotation)!;
    const inner: SuggestedField[] = [];
    walk(child, frame, inner, warnings, taken, seenIds, inside);
    const t = inner[0];
    if (t && (t.type === "text" || t.type === "multiline")) {
      const box = node.absoluteBoundingBox!;
      const childBox = child.absoluteBoundingBox!;
      const plate = visibleFills(node)[0];
      const outline = outlineOf(node);
      // A turned pill's bounding boxes aren't its own, so its insets come
      // from the true sizes.
      const inset = at.rotation === undefined ? childBox.x - box.x : (at.width - t.width) / 2;
      out.push({
        ...t,
        label: node.name,
        sourceNodeId: node.id,
        x: at.x,
        y: at.y,
        width: at.width,
        height: at.height,
        rotation: at.rotation,
        anchor: at.anchor,
        // The plate shrink-wraps the text and the box places the plate: the
        // container's own centering is what these reproduce. Lines in an
        // outlined box keep the side they sit on.
        align: outline && t.type === "multiline" ? t.align : "center",
        verticalAlign: undefined,
        ...pillOpacity(node, child, t),
        // An outline with no fill sits on a plate that paints nothing: the
        // plate is what makes the text a pill.
        plateColor: plate?.color
          ? toHexAlpha(plate.color, plate.opacity ?? 1)
          : `${toHex(outline!.color!)}00`,
        ...(outline ? strokePropsOf(node, warn) : {}),
        platePaddingX: plateInset(inset, t.type === "text", at.width, t.width),
        // The plate hugs whole line boxes, so its padding is what is left
        // of the container around them: a cap-trimmed text box is shorter
        // than the lines the renderer paints, and padding measured from it
        // drew the pill taller than designed (93 for a 76 pill).
        platePaddingY: Math.max(0, px((at.height - t.height) / 2)),
        // An UNSET radius on a plated field renders the pill default, so a
        // square container must store explicit zeros to stay square.
        cornerRadius: cornerRadiusOf(node) ?? { tl: 0, tr: 0, br: 0, bl: 0 },
      });
      return;
    }
    // pillContainer guarantees the text branch produced a field; nothing to
    // do here but fall through defensively (the child is already consumed).
  }
  if (place && containerFill) {
    const common = {
      id: crypto.randomUUID(),
      label: node.name,
      fieldKey: slug(node.name, taken),
      type: "shape" as const,
      shape: "rect" as const,
      sourceNodeId: node.id,
      ...place,
      cornerRadius: cornerRadiusOf(node),
      ...strokePropsOf(node, warn),
      effects: effectsOf(node, warn, { turn }),
      static: true as const,
    };
    if (containerFill.type === "SOLID" && containerFill.color) {
      out.push({
        ...common,
        colorHex: toHex(containerFill.color),
        opacity: foldedOpacity(node, containerFill),
      });
    } else {
      out.push({
        ...common,
        textGradient: gradientOf(
          containerFill,
          place.width,
          place.height,
          warn,
          shapeSurface("rect", place, common),
        ),
        opacity: foldedOpacity(node, containerFill),
      });
    }
    descend();
    return;
  }

  // The classic photo-in-a-shape pattern: a GROUP/FRAME whose first visible
  // child is the mask and the rest carry the photo(s), no text anywhere.
  // ONE image field reproduces it — geometry from the mask, artwork from
  // the group's own render (masks applied, so the crop is exact;
  // liftDescends is false via isRasterLeaf, so decompose skips the whole
  // subtree and nothing paints twice). A plain/rounded RECTANGLE clipping
  // by its outline needs only cornerRadius; every other shape (an
  // alpha-image mask, an ellipse, a custom path) rides as a real alpha mask:
  // maskNodeId asks the caller to render the mask child alone, and the
  // field clips whatever image it holds — member replacements included — to
  // that render's alpha. LUMINANCE masks (white-shows semantics the alpha
  // channel can't carry) keep the bake, with the warning below.
  if (place && (node.type === "GROUP" || node.type === "FRAME")) {
    const kids = (node.children ?? []).filter((c) => c.visible !== false);
    const mask = kids[0];
    const rest = kids.slice(1);
    if (
      mask?.isMask &&
      rest.length > 0 &&
      !subtreeHasText(node) &&
      rest.every((c) => visibleFills(c).some((f) => f.type === "IMAGE"))
    ) {
      // Absent maskType, an image-filled mask is treated as ALPHA (the fill's
      // alpha is what such a layer masks with) and anything else as the
      // OUTLINE default.
      const maskType =
        mask.maskType ?? (visibleFills(mask).some((f) => f.type === "IMAGE") ? "ALPHA" : "VECTOR");
      if (maskType !== "LUMINANCE") {
        const outlineRect = mask.type === "RECTANGLE" && maskType !== "ALPHA";
        const { rotation: tilt } = transformOf(mask, inside);
        const maskPlace = placementOf(mask, frame, tilt);
        // How far the group and what is around it turn the mask.
        const maskTurn = isUpright(inside) ? undefined : tilt;
        const photo = maskPlace ? maskedPhotoOf(mask, rest, maskTurn !== undefined) : undefined;
        // Rounded corners turn with the photo, and they can draw a circle.
        const circle =
          maskTurn !== undefined && maskType !== "ALPHA" ? circleCorners(mask) : undefined;
        const turns = photo && (outlineRect || circle) && !flips(inside);
        // Rendered alone, any other mask has the turn in its pixels too, so it
        // can only clip a render that has it. The two are the same size when
        // the photo covers the mask and no effect reaches past it.
        if (maskPlace && (changed || maskTurn !== undefined) && !turns) {
          const fits = photo && !outlineRect && !visibleEffects(node).length;
          out.push({
            ...pictureOf(node, frame, taken, warn),
            ...(fits ? { maskNodeId: mask.id } : {}),
          });
          return;
        }
        if (maskPlace && photo) {
          // The top photo covers the mask, so it is all that shows: land its
          // own fill with its position inside the mask, and the field stays
          // replaceable with the designer's crop.
          out.push({
            id: crypto.randomUUID(),
            label: node.name,
            fieldKey: slug(node.name, taken),
            type: "image",
            sourceNodeId: node.id,
            ...maskPlace,
            objectFit: "cover",
            fillImageRef: photo.imageRef,
            imageRect: photo.rect,
            // The group render used to carry the group's own shadow; with the
            // bare fill it rides as an effect, following the mask's shape.
            effects: effectsOf(node, warn, { turn: maskTurn }),
            ...(outlineRect || circle
              ? { cornerRadius: circle ?? cornerRadiusOf(mask) }
              : { maskNodeId: mask.id }),
            opacity: opacityOf(node),
            static: true,
          });
          return;
        }
        if (maskPlace) {
          out.push({
            id: crypto.randomUUID(),
            label: node.name,
            fieldKey: slug(node.name, taken),
            type: "image",
            sourceNodeId: node.id,
            ...maskPlace,
            objectFit: "cover",
            ...(outlineRect ? { cornerRadius: cornerRadiusOf(mask) } : { maskNodeId: mask.id }),
            opacity: opacityOf(node),
            static: true,
          });
          return;
        }
      }
    }
  }

  // A raster leaf's artwork can't be reconstructed from properties — its
  // whole subtree ships as one render in the plate, so nothing inside it
  // may lift (a lifted child would paint twice). Text swallowed this way
  // silently disappearing from the field list reads as a broken import, so
  // say where it went — and a swallowed PHOTO is worse: baked, it can never
  // become member-replaceable, so that bake is never silent.
  if (isRasterLeaf(node)) {
    if (subtreeHasText(node)) {
      warn("text inside this flattened group ships as artwork — it can't become a field.", "info");
    }
    if (subtreeHasImageFill(node)) {
      warn(
        (node.children ?? []).some((c) => c.isMask)
          ? "this masked image is baked into the background; members can't replace it."
          : "an image inside this flattened layer is baked into the background; members can't replace it.",
      );
    }
    return;
  }
  // An image fill the walk could not lift (an exotic node type — the
  // rect/frame/ellipse branch above catches the liftable ones) bakes into
  // the plate. Never silently: a baked photo can't become a member field.
  if (imageFill) {
    warn("an image fill on this layer is baked into the background; members can't replace it.");
  }
  descend();
}

// ---------------------------------------------------------------------------
// Common extractor output — every source produces this shape.
// ---------------------------------------------------------------------------

export interface ExtractedElement {
  sourceId: string; // Figma node id or Canva locator_id
  kind: "text" | "image" | "shape";
  /** Source layer name — the label a synthesized Fixed field lands with. */
  label?: string;
  /** Shape elements: which primitive, plus the styling a shape field needs
   * to reconstruct the artwork exactly (Figma path only — Canva shapes stay
   * baked in the flat export). */
  shape?: "rect" | "ellipse" | "triangle" | "star";
  cornerRadius?: { tl: number; tr: number; br: number; bl: number };
  textGradient?: ImportedGradient;
  /** The stroke and depth lifted with the node (brand-system Phase 4), so
   * a field built from this element keeps them. */
  strokeColor?: string;
  strokeWidthPx?: number;
  strokeAlign?: "center" | "outside";
  effects?: ImportedEffect[];
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  /** Rotated elements are center-anchored (x/y are the box center — the
   * rotation origin); dropping this renders them offset by half their size. */
  anchor?: "topLeft" | "center";
  opacity?: number;
  text?: string; // source content, for Claude's context
  fontFamily?: string; // Figma only — Canva has no family name
  fontWeight?: number;
  fontSizePx?: number;
  colorHex?: string;
  align?: "left" | "center" | "right";
  uppercase?: boolean;
  letterSpacingPx?: number;
  lineHeight?: number;
  /** Source-declared intent. Canva sets these from `locked` and `replaceable`;
   *  Figma leaves them undefined. */
  sourceLocked?: boolean;
  sourceReplaceable?: boolean;
}

export interface ExtractionResult {
  backgroundUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  elements: ExtractedElement[];
  sourceUrl?: string; // enables the layered recompose
  warnings: string[];
}
