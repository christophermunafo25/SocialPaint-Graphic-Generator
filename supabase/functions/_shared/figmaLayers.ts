// Frame decomposition, extracted PURE from figma-layers/index.ts so vitest
// can cover it. Walks a Figma frame's children in paint order and reduces
// them to paintable units, EXCLUDING the nodes the admin turned into
// editable fields.
//
// Subtleties this owns:
//
//  - Image-fill crops. A cropped image fill arrives as scaleMode STRETCH
//    with an `imageTransform` affine mapping layer space onto normalized
//    image space. The transform rides along on the unit so the client can
//    draw the exact crop instead of approximating with a center cover.
//
//  - Paint order versus the lifted fields. The recomposed background is ONE
//    layer that sits UNDER every field, so any unit that paints AFTER an
//    excluded node it overlaps (e.g. a fade gradient over a lifted photo)
//    cannot go into the background — it would drop beneath the field and
//    change the image. Such units are marked `afterExcluded: k` (they paint
//    directly above the k-th excluded node they overlap) and the client
//    lifts them into static fields at the right z instead of baking them.
//
//  - Masks and clipping. A mask node emits no unit of its own; the siblings
//    painted above it are clipped to the mask's bounding box (a rectangular
//    approximation of a true alpha mask). Containers with clipsContent clip
//    the units their descent produces the same way.

import {
  aroundChildren,
  cornerRadiusOf,
  isRasterLeaf,
  isUpright,
  liftDescends,
  mirrorIn,
  px,
  subtreeHasImageFill,
  textLines,
  transformOf,
  uniformStroke,
  UNMIRRORED_PHOTO,
  withMirror,
  type ImportWarning,
  type PredicateNode,
  type TextLines,
} from "./extract.ts";
import { IDENTITY, plainBlend, visible, type Matrix } from "./figmaVector.ts";

export type { ImportWarning };
export { warningStrings } from "./extract.ts";

export interface Paint {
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
  /** 2×3 affine (rows [a, c, tx] / [b, d, ty]) mapping the layer's unit
   * square onto normalized image coordinates — present on cropped fills. */
  imageTransform?: number[][];
  /** How far a photo is turned in its box, and Figma's changes to its colors. */
  rotation?: number;
  filters?: Record<string, number>;
  blendMode?: string;
}

/** What sets a part of a text off from the rest of it. */
type PartStyle = NonNullable<PredicateNode["styleOverrideTable"]>[string] & {
  textDecoration?: string;
  fontVariantPosition?: string;
  opentypeFlags?: Record<string, number>;
};

export interface LayerNode {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  opacity?: number;
  blendMode?: string;
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  /** The box the node actually PAINTS into — effects included. Figma's
   * image renders cover THIS box, not the layout box: a drop shadow makes
   * the PNG larger than absoluteBoundingBox, so a node unit must place at
   * render bounds or the artwork lands squeezed and shifted. */
  absoluteRenderBounds?: { x: number; y: number; width: number; height: number } | null;
  /** Rotation lives here (fetched with geometry=paths), relative to the node
   * around this one; `size` is the true unrotated size — the AABB of a rotated
   * node is the wrong box. */
  relativeTransform?: number[][];
  size?: { x: number; y: number };
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
  clipsContent?: boolean;
  fills?: Paint[];
  strokes?: Paint[];
  strokeWeight?: number;
  strokeAlign?: string;
  strokeDashes?: number[];
  individualStrokeWeights?: { top: number; right: number; bottom: number; left: number };
  effects?: Array<{ type: string; visible?: boolean; blendMode?: string }>;
  isMask?: boolean;
  /** Vector fill paths (geometry=paths); pruned trees carry presence only. */
  fillGeometry?: Array<{ path?: string; windingRule?: string }>;
  hasFillGeometry?: boolean;
  /** What pillContainer reads of how a box and its text size themselves:
   * how the text layer resizes and trims, its lines, and the box's auto
   * layout. The browser reads the rest (src/lib/figma/drawnWidth.ts): how the
   * text is aligned, whether it or a part of it is underlined, raised or
   * lowered, or has any OpenType features switched on, and whether a part of
   * it may be in another cut of the font. */
  style?: {
    textAutoResize?: string;
    leadingTrim?: string;
    textAlignHorizontal?: string;
    textDecoration?: string;
    fontVariantPosition?: string;
    opentypeFlags?: Record<string, number>;
    mixedCuts?: boolean;
  };
  /** Text only. Pruned trees keep the lines, and the copy they are counted
   * from stays behind, with the styles its parts are set in. */
  characters?: string;
  characterStyleOverrides?: number[];
  styleOverrideTable?: Record<string, PartStyle>;
  lines?: TextLines;
  layoutMode?: string;
  /** The first layer paints on top of the next, not under it. */
  itemReverseZIndex?: boolean;
  primaryAxisSizingMode?: string;
  counterAxisSizingMode?: string;
  layoutSizingHorizontal?: string;
  paddingLeft?: number;
  paddingRight?: number;
  children?: LayerNode[];
}

export interface CornerRadii {
  tl: number;
  tr: number;
  br: number;
  bl: number;
}

export interface Unit {
  kind: "node" | "solid" | "gradient" | "imageFill" | "stroke";
  /** Source layer name — becomes the field label if this unit is lifted. */
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  nodeId?: string; // pending render
  url?: string;
  color?: string;
  opacity?: number;
  stops?: Array<{ position: number; color: string }>;
  handles?: Array<{ x: number; y: number }>;
  /** Which gradient primitive to build ("linear" when absent — every unit
   * saved before this field existed is linear). Diamond gradients never get
   * here; they fall back to a flat color with a warning. */
  gradientType?: "linear" | "radial" | "angular";
  /** Crop transform for imageFill units (see Paint.imageTransform). */
  transform?: number[][];
  /** Degrees about the unit's center (CSS convention) — fills of a node that
   * is rotated, by itself or by what is around it. Node-render units never
   * carry this: Figma bakes the whole rotation into the PNG. */
  rotation?: number;
  /** Rounded corners for solid/gradient/stroke rect units and image fills. A
   * stroke's are its path's, and one under 0 is a corner the line is more than
   * twice as thick as. */
  cornerRadius?: CornerRadii;
  /** Frame-relative clip rect: the unit draws only inside it (mask or
   * clipsContent ancestor). */
  clip?: { x: number; y: number; width: number; height: number };
  /** Stroke units: line width in px (the rect is the stroked path). */
  strokeWeight?: number;
  /** VECTOR nodes: SVG path data recorded for a future vector-native pass —
   * the unit still ships as a raster render today. */
  pathData?: string;
  /** Set when this unit paints ABOVE the k-th excluded node (1-based, in
   * encounter order) and overlaps it. Anchored at the LAST excluded node it
   * overlaps, so interleaved stacks keep their z. Absent → safe to bake
   * into the background. */
  afterExcluded?: number;
}

export const rgba = (c: { r: number; g: number; b: number; a?: number }, opacity = 1): string =>
  `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${((c.a ?? 1) * opacity).toFixed(3)})`;

export function subtreeHasExcluded(node: LayerNode, excluded: Set<string>): boolean {
  if (excluded.has(node.id)) return true;
  return (node.children ?? []).some((c) => subtreeHasExcluded(c, excluded));
}

/** Frosted-glass panels blur whatever sits BEHIND them — rendered in
 * isolation there is nothing to blur, so the pane comes back flat. The
 * approximation ships (the translucent fill still reads), but the admin
 * should hear about it. */
function subtreeHasBackgroundBlur(node: LayerNode): boolean {
  if ((node.effects ?? []).some((e) => e.type === "BACKGROUND_BLUR" && e.visible !== false)) {
    return true;
  }
  return (node.children ?? []).some(subtreeHasBackgroundBlur);
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const intersect = (a: Box | undefined, b: Box): Box => {
  if (!a) return b;
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y),
  };
};

/** Walk state threaded through one decomposition. */
export interface DecomposeCtx {
  frame: { x: number; y: number };
  excluded: Set<string>;
  units: Unit[];
  warnings: ImportWarning[];
  /** Frame-relative boxes of excluded nodes already passed in paint order. */
  passedExcluded: Box[];
}

const newCtx = (root: LayerNode, excludeNodeIds: string[] = []): DecomposeCtx => ({
  frame: root.absoluteBoundingBox!,
  excluded: new Set(excludeNodeIds),
  units: [],
  warnings: [],
  passedExcluded: [],
});

const relBox = (box: Box, frame: { x: number; y: number }, round = Math.round): Box => ({
  x: round(box.x - frame.x),
  y: round(box.y - frame.y),
  width: round(box.width),
  height: round(box.height),
});

const warn = (
  ctx: DecomposeCtx,
  node: LayerNode,
  issue: string,
  severity: "info" | "degraded" = "degraded",
): void => {
  ctx.warnings.push({ layer: node.name, nodeId: node.id, issue, severity });
};

/** Mark a unit that must stay above already-passed excluded nodes. Anchors
 * at the LAST excluded node the unit overlaps — anchoring at the most
 * recent excluded node regardless of overlap misplaces overlays once three
 * or more lifted elements interleave. `shown` is where the unit is on the
 * canvas. */
function stampOrder(ctx: DecomposeCtx, unit: Unit, shown: Box = unit): Unit {
  for (let i = ctx.passedExcluded.length - 1; i >= 0; i--) {
    if (overlaps(ctx.passedExcluded[i], shown)) {
      unit.afterExcluded = i + 1;
      break;
    }
  }
  return unit;
}

/** Geometry a fill or stroke unit draws with: rotated nodes place at their
 * true (unrotated) size around the AABB center with the rotation on the
 * unit; unrotated nodes keep the exact rounded-AABB behavior that shipped. */
function unitGeometry(
  node: LayerNode,
  ctx: DecomposeCtx,
  around: Matrix,
  round = Math.round,
): { x: number; y: number; width: number; height: number; rotation?: number } {
  const box = node.absoluteBoundingBox!;
  const { rotation, size } = transformOf(node, around);
  if (rotation !== undefined && size) {
    const cx = box.x - ctx.frame.x + box.width / 2;
    const cy = box.y - ctx.frame.y + box.height / 2;
    return {
      x: round(cx - size.x / 2),
      y: round(cy - size.y / 2),
      width: round(size.x),
      height: round(size.y),
      rotation,
    };
  }
  return relBox(box, ctx.frame, round);
}

/** Corners with their edge moved out by `by` px, or in when negative. A square
 * one stays square. A round one is never 0, and is under it where the edge goes
 * in further than the corner is round, so moving it back out gives the corner
 * Figma has. */
const cornersMoved = (r: CornerRadii, by: number): CornerRadii => {
  const moved = (v: number) => (v > 0 ? v + by || -0.001 : 0);
  return { tl: moved(r.tl), tr: moved(r.tr), br: moved(r.br), bl: moved(r.bl) };
};

/** STRETCH carries the exact crop in imageTransform; FILL is the cover
 * behavior the client draws by default. Anything else is approximate. */
function warnOfFit(node: LayerNode, fill: Paint, ctx: DecomposeCtx): void {
  if (fill.scaleMode && fill.scaleMode !== "FILL" && fill.scaleMode !== "STRETCH") {
    warn(ctx, node, `image fill uses ${fill.scaleMode} — approximated as cover.`);
  }
}

function warnOfGlass(node: LayerNode, ctx: DecomposeCtx): void {
  if (!subtreeHasBackgroundBlur(node)) return;
  warn(
    ctx,
    node,
    "frosted-glass blur can't be reproduced — the panel renders with its tint only.",
    "info",
  );
}

/** The boxes a node's own fills and borders paint. Here and in the walk below,
 * `around` is everything that turns and flips the node from outside. */
export function fillUnits(
  node: LayerNode,
  ctx: DecomposeCtx,
  clip?: Box,
  around: Matrix = IDENTITY,
): Unit[] {
  const box = node.absoluteBoundingBox;
  if (!box) return [];
  const mirror = mirrorIn(node, around);
  node = withMirror(node, mirror);
  const base = unitGeometry(node, ctx, around);
  const cornerRadius = cornerRadiusOf(node);
  const nodeOpacity = node.opacity ?? 1;
  const units: Unit[] = [];
  for (const fill of node.fills ?? []) {
    if (fill.visible === false) continue;
    if (fill.type === "SOLID" && fill.color) {
      units.push({
        kind: "solid",
        name: node.name,
        ...base,
        cornerRadius,
        color: rgba(fill.color, (fill.opacity ?? 1) * nodeOpacity),
      });
    } else if (
      (fill.type === "GRADIENT_LINEAR" ||
        fill.type === "GRADIENT_RADIAL" ||
        fill.type === "GRADIENT_ANGULAR") &&
      fill.gradientStops
    ) {
      units.push({
        kind: "gradient",
        name: node.name,
        ...base,
        cornerRadius,
        gradientType:
          fill.type === "GRADIENT_RADIAL"
            ? "radial"
            : fill.type === "GRADIENT_ANGULAR"
              ? "angular"
              : "linear",
        opacity:
          fill.opacity !== undefined || nodeOpacity < 1
            ? (fill.opacity ?? 1) * nodeOpacity
            : undefined,
        stops: fill.gradientStops.map((s) => ({ position: s.position, color: rgba(s.color) })),
        handles: fill.gradientHandlePositions,
      });
    } else if (fill.type === "IMAGE" && fill.imageRef) {
      units.push({
        kind: "imageFill",
        name: node.name,
        ...base,
        cornerRadius,
        url: `imageref:${fill.imageRef}`,
        opacity:
          fill.opacity !== undefined || nodeOpacity < 1
            ? (fill.opacity ?? 1) * nodeOpacity
            : undefined,
        transform: fill.imageTransform,
      });
      warnOfFit(node, fill, ctx);
      if (mirror.includes(-1)) warn(ctx, node, UNMIRRORED_PHOTO);
    } else if (fill.type?.startsWith("GRADIENT")) {
      if (fill.gradientStops?.length) {
        units.push({
          kind: "solid",
          name: node.name,
          ...base,
          cornerRadius,
          color: rgba(fill.gradientStops[0].color, (fill.opacity ?? 1) * nodeOpacity),
        });
      }
      warn(ctx, node, `${fill.type} approximated with a flat color.`);
    }
  }
  // Uniform solid strokes survive the plate as real outline units instead of
  // vanishing (or warning) — anything fancier still warns.
  const weight = node.strokeWeight ?? 0;
  // One around a fill keeps to the fill's edge, which is on whole pixels. On
  // its own it keeps the box Figma drew.
  const edge = units.length ? base : unitGeometry(node, ctx, around, px);
  for (const stroke of node.strokes ?? []) {
    if (stroke.visible === false) continue;
    if (stroke.type === "SOLID" && stroke.color && weight > 0) {
      // Canvas strokes paint centered on the path; move the path so INSIDE /
      // OUTSIDE alignments land where Figma drew them.
      const shift =
        node.strokeAlign === "INSIDE"
          ? weight / 2
          : node.strokeAlign === "OUTSIDE"
            ? -weight / 2
            : 0;
      units.push({
        kind: "stroke",
        name: node.name,
        x: edge.x + shift,
        y: edge.y + shift,
        width: edge.width - shift * 2,
        height: edge.height - shift * 2,
        rotation: edge.rotation,
        cornerRadius: cornerRadius && cornersMoved(cornerRadius, -shift),
        strokeWeight: weight,
        color: rgba(stroke.color, (stroke.opacity ?? 1) * nodeOpacity),
      });
      if (node.strokeDashes?.length) {
        warn(ctx, node, "dashed border approximated as solid.", "info");
      }
    } else {
      warn(ctx, node, "this border style can't be reproduced exactly.");
    }
  }
  if (clip) {
    for (const u of units) {
      // A clipped axis-aligned solid rect IS its intersection with the clip —
      // fold the clip into the geometry so the unit stays exact even if it is
      // later lifted into a field (fields have no clip concept). Gradients
      // and image fills keep the clip: their paint maps to the full box.
      if (u.kind === "solid" && !u.rotation && !u.cornerRadius) {
        const boxed = intersect(clip, u);
        u.x = boxed.x;
        u.y = boxed.y;
        u.width = boxed.width;
        u.height = boxed.height;
      } else {
        u.clip = clip;
      }
    }
  }
  // A unit's own box is the one from before it turns.
  const shown = isUpright(around) ? undefined : relBox(box, ctx.frame);
  return units.map((u) => stampOrder(ctx, u, shown));
}

export function decompose(
  node: LayerNode,
  ctx: DecomposeCtx,
  clip?: Box,
  around: Matrix = IDENTITY,
): void {
  if (node.visible === false) return;
  const box = node.absoluteBoundingBox;
  if (ctx.excluded.has(node.id)) {
    // Lifted off the background entirely — but remember where it painted:
    // anything after this point that overlaps it must stay above it. When
    // the field extraction descended this container (liftDescends — its
    // artwork is the bare fill), classify the children too, so nested lifts
    // and leftover decoration both survive. When the walk BAKED the children
    // into a whole-node render, do NOT descend — emitting them here would
    // paint every nested element twice.
    if (box) ctx.passedExcluded.push(relBox(box, ctx.frame));
    if (liftDescends(node)) {
      const childClip = node.clipsContent && box ? intersect(clip, relBox(box, ctx.frame)) : clip;
      descendChildren(node, ctx, childClip, around);
    }
    return;
  }
  if (!box) return;

  if (!subtreeHasExcluded(node, ctx.excluded)) {
    // Figma's PNG covers the RENDER bounds (effects included) — place the
    // unit there, or a drop shadow squeezes the artwork into the smaller
    // layout box and shifts everything by the shadow margin.
    const paintBox = node.absoluteRenderBounds ?? box;
    const unit: Unit = {
      kind: "node",
      name: node.name,
      nodeId: node.id,
      ...relBox(paintBox, ctx.frame),
    };
    if (clip) unit.clip = clip;
    if (node.type === "VECTOR") {
      const paths = (node.fillGeometry ?? [])
        .map((g) => g.path)
        .filter((p): p is string => Boolean(p));
      if (paths.length) unit.pathData = paths.join(" ");
    }
    ctx.units.push(stampOrder(ctx, unit));
    warnOfGlass(node, ctx);
    return;
  }

  // Container holding an excluded node: paint its own fills, then recurse.
  const childClip = node.clipsContent ? intersect(clip, relBox(box, ctx.frame)) : clip;
  ctx.units.push(...fillUnits(node, ctx, clip, around));
  if ((node.effects ?? []).some((e) => e.visible !== false)) {
    warn(ctx, node, "effects on this container can't be reproduced exactly.");
  }
  descendChildren(node, ctx, childClip, around);
}

/** Children in paint order, honoring masks: a mask node emits no unit, and
 * the siblings painted above it clip to its bounding box (rectangular
 * approximation of a true alpha mask). */
function descendChildren(
  node: LayerNode,
  ctx: DecomposeCtx,
  clip?: Box,
  around: Matrix = IDENTITY,
): void {
  const inside = aroundChildren(node, around);
  let activeClip = clip;
  for (const child of node.children ?? []) {
    if (child.isMask) {
      if (child.visible === false || !child.absoluteBoundingBox) continue;
      activeClip = intersect(clip, relBox(child.absoluteBoundingBox, ctx.frame));
      if (child.type !== "RECTANGLE") {
        warn(ctx, child, "non-rectangular mask approximated with a rectangular clip.");
      }
      continue;
    }
    decompose(child, ctx, activeClip, inside);
  }
}

/** What is left of a pasted layer that lifted as an element. Most elements
 * paint the whole layer, so all that can be left is inside it, when the walk
 * descended. A photo's element can paint less:
 *
 *  - One image fill of the layer. Its other fills and its border come through
 *    under and over the photo, in Figma's order, and the layers inside go on
 *    top.
 *  - The photo inside a mask. The fills and border of the frame around the
 *    mask come through under it.
 *
 * Nothing is clipped to the layer, because these pieces land as elements and
 * an element can't be clipped. */
function decomposeLiftedRoot(root: LayerNode, ctx: DecomposeCtx, photoRef?: string): void {
  const fills = root.fills ?? [];
  const isPhoto = (f: Paint) => f.type === "IMAGE" && f.visible !== false;
  // The one fill the element draws, when it draws no more than that.
  const drawn = photoRef ? fills.findIndex((f) => isPhoto(f) && f.imageRef === photoRef) : -1;
  // A layer that holds a mask lifts only as the photo in it or as vector art.
  const cutToMask =
    !fills.some(isPhoto) &&
    (root.children ?? []).some((c) => c.isMask) &&
    subtreeHasImageFill(root);
  if (cutToMask) ctx.units.push(...fillUnits(root, ctx));
  if (drawn > 0) {
    ctx.units.push(...fillUnits({ ...root, fills: fills.slice(0, drawn), strokes: [] }, ctx));
  }
  const under = ctx.units.length;
  ctx.passedExcluded.push(relBox(root.absoluteBoundingBox!, ctx.frame));
  if (drawn >= 0) {
    warnOfFit(root, fills[drawn], ctx);
    ctx.units.push(...fillUnits({ ...root, fills: fills.slice(drawn + 1) }, ctx));
  }
  if (drawn >= 0 || liftDescends(root)) descendChildren(root, ctx);
  // The rest paints over the element, even a layer that sits outside its box.
  for (const unit of ctx.units.slice(under)) unit.afterExcluded ??= 1;
}

/** How wide a layer's border is at its widest. Figma can send a weight of 0
 * next to the sides that have one. */
function borderWeight(node: LayerNode): number {
  if (!visible(node.strokes).length) return 0;
  const sides = node.individualStrokeWeights;
  return sides
    ? Math.max(sides.top, sides.right, sides.bottom, sides.left)
    : (node.strokeWeight ?? 1);
}

/** Whether a layer paints anything, itself or through what it holds. A widget
 * doesn't say what it paints. */
function paintsAnything(node: LayerNode): boolean {
  if (node.visible === false || node.opacity === 0) return false;
  const inks = (paints: Paint[] | undefined) =>
    visible(paints).some((p) => (p.opacity ?? 1) > 0 && (p.color?.a ?? 1) > 0);
  return (
    node.type === "WIDGET" ||
    inks(node.fills) ||
    (borderWeight(node) > 0 && inks(node.strokes)) ||
    (node.children ?? []).some(paintsAnything)
  );
}

/** Whether a layer, or one inside it, blends with what is under it. */
const blends = (node: LayerNode): boolean =>
  ![node, ...visible(node.fills), ...visible(node.strokes), ...visible(node.effects)].every(
    plainBlend,
  ) || (node.children ?? []).some(blends);

const BOX_TYPES = new Set([
  "RECTANGLE",
  "FRAME",
  "GROUP",
  "SECTION",
  "COMPONENT",
  "COMPONENT_SET",
  "INSTANCE",
]);
const BOX_FILLS = new Set(["SOLID", "GRADIENT_LINEAR", "GRADIENT_RADIAL"]);
const isPlainPhoto = (f: Paint): boolean =>
  f.type === "IMAGE" &&
  f.scaleMode === "FILL" &&
  !f.rotation &&
  !Object.values(f.filters ?? {}).some(Boolean);

/** Whether the boxes fillUnits makes look like what a layer paints itself: a
 * rectangle, with fills and a border an element can have. Frosted glass
 * counts, because Figma's picture of the layer has no blur either. */
function paintsAsBoxes(node: LayerNode): boolean {
  const fills = visible(node.fills);
  const strokes = borderWeight(node) > 0 ? visible(node.strokes) : [];
  return (
    BOX_TYPES.has(node.type) &&
    visible(node.effects).every((e) => e.type === "BACKGROUND_BLUR") &&
    fills.every((f) => BOX_FILLS.has(f.type) || isPlainPhoto(f)) &&
    strokes.every((s) => s.type === "SOLID") &&
    (!strokes.length || (uniformStroke(node) && !node.strokeDashes?.length)) &&
    [...fills, ...strokes].every(plainBlend) &&
    // A layer fades as one, and two faded boxes show through each other.
    ((node.opacity ?? 1) >= 1 || fills.length + strokes.length < 2)
  );
}

/** Whether the layers in a container look the same as pictures of their own on
 * top of its boxes. Figma trims a layer's picture to the frame that clips it and
 * leaves out the rest: the fade, mask and rounded corners around the layer, the
 * border drawn over it, and whatever it blends with. */
function comesApart(node: LayerNode, inside: LayerNode[]): boolean {
  if (!inside.length) return true;
  if ((node.opacity ?? 1) < 1 || visible(node.children).some((c) => c.isMask)) return false;
  if (inside.some((c) => blends(c) || subtreeHasBackgroundBlur(c))) return false;
  const border = borderWeight(node);
  if (!node.clipsContent && !border) return true;
  if (transformOf(node).rotation !== undefined) return false;
  // How far in a layer has to stay to be clear of the border and the corners.
  const within = node.strokeAlign === "INSIDE" ? 1 : node.strokeAlign === "OUTSIDE" ? 0 : 0.5;
  const radius = Math.max(0, ...Object.values(cornerRadiusOf(node) ?? {}));
  const rim = border * within + radius * (1 - Math.SQRT1_2) - 0.5;
  const box = node.absoluteBoundingBox!;
  return inside.every((c) => {
    const b = c.absoluteRenderBounds ?? c.absoluteBoundingBox!;
    return (
      b.x >= box.x + rim &&
      b.y >= box.y + rim &&
      b.x + b.width <= box.x + box.width - rim &&
      b.y + b.height <= box.y + box.height - rim
    );
  });
}

/** A pasted layer no element took any part of. A rectangle lands as the boxes
 * it is painted with, which stay editable, and each layer in it as Figma's
 * picture of that layer. Where those would look different, it all lands as
 * one picture, as it would inside a frame. */
export function decomposeUnclaimed(root: LayerNode): {
  units: Unit[];
  warnings: ImportWarning[];
} {
  const ctx = newCtx(root);
  // Figma gives no painted area to a layer nobody can see, such as one its frame
  // cuts off whole.
  const inside = (root.children ?? []).filter(
    (c) => c.absoluteRenderBounds !== null && paintsAnything(c),
  );
  if (root.itemReverseZIndex) inside.reverse();
  if (paintsAsBoxes(root) && comesApart(root, inside)) {
    const strokes = borderWeight(root) > 0 ? root.strokes : [];
    const own = { ...root, strokes, children: inside };
    ctx.units.push(...fillUnits(own, ctx));
    warnOfGlass(own, ctx);
    descendChildren(own, ctx);
  } else if (paintsAnything(root)) {
    decompose(root, ctx);
  }
  return { units: ctx.units, warnings: ctx.warnings };
}

/** Decompose a full frame: the frame's own background fills first (always
 * background — nothing has painted yet), then children in paint order. A
 * layer pasted on its own is the frame here and may itself have lifted; a
 * template's frame never does. `photoRef` is the image fill the pasted layer's
 * element draws, when that is all it draws. */
export function decomposeFrame(
  root: LayerNode,
  excludeNodeIds: string[],
  photoRef?: string,
): { units: Unit[]; warnings: ImportWarning[] } {
  const ctx = newCtx(root, excludeNodeIds);
  if (ctx.excluded.has(root.id)) {
    decomposeLiftedRoot(root, ctx, photoRef);
  } else {
    ctx.units.push(...fillUnits(root, ctx));
    descendChildren(root, ctx, undefined);
  }
  return { units: ctx.units, warnings: ctx.warnings };
}

/** What can set a part of a text off and leave its font as it was. */
const NOT_ITS_FONT = [
  "fills",
  "hyperlink",
  "opentypeFlags",
  "textDecoration",
  "fontVariantPosition",
];

/** Whether a part of a text may be in another cut of its font than the rest,
 * such as a condensed one. When nothing the API says sets it off, it can be
 * the font's width that does, which the API leaves out. */
function mayBeRecut(part: PartStyle, whole: LayerNode["style"]): boolean {
  const [its, own] = [part, whole] as Array<Record<string, unknown>>;
  const setsOff = (key: string) =>
    its[key] !== undefined && JSON.stringify(its[key]) !== JSON.stringify(own[key]);
  return setsOff("fontStyle") || setsOff("fontPostScriptName") || !NOT_ITS_FONT.some(setsOff);
}

/** Strip a fetched node tree down to what decomposition reads, so the tree
 * can ride along in the import response (one Figma fetch, one tree, shared
 * by both walks) without shipping megabytes of vector path data. Geometry
 * presence survives as `hasFillGeometry` — isRasterLeaf needs it — and so
 * does how a box and its text size themselves, which pillContainer needs. */
export function pruneTree(node: LayerNode): LayerNode {
  const out: LayerNode = {
    id: node.id,
    name: node.name,
    type: node.type,
  };
  if (node.visible !== undefined) out.visible = node.visible;
  if (node.opacity !== undefined) out.opacity = node.opacity;
  if (node.absoluteBoundingBox) out.absoluteBoundingBox = node.absoluteBoundingBox;
  if (node.absoluteRenderBounds !== undefined) out.absoluteRenderBounds = node.absoluteRenderBounds;
  if (node.relativeTransform) out.relativeTransform = node.relativeTransform;
  if (node.size) out.size = node.size;
  if (node.cornerRadius !== undefined) out.cornerRadius = node.cornerRadius;
  if (node.rectangleCornerRadii) out.rectangleCornerRadii = node.rectangleCornerRadii;
  if (node.clipsContent !== undefined) out.clipsContent = node.clipsContent;
  if (node.fills) out.fills = node.fills;
  if (node.strokes) out.strokes = node.strokes;
  if (node.strokeWeight !== undefined) out.strokeWeight = node.strokeWeight;
  if (node.strokeAlign !== undefined) out.strokeAlign = node.strokeAlign;
  if (node.strokeDashes) out.strokeDashes = node.strokeDashes;
  if (node.individualStrokeWeights) out.individualStrokeWeights = node.individualStrokeWeights;
  if (node.effects) out.effects = node.effects;
  if (node.isMask !== undefined) out.isMask = node.isMask;
  if (node.fillGeometry?.length || node.hasFillGeometry) out.hasFillGeometry = true;
  if (node.style) {
    const { textAutoResize, leadingTrim, textAlignHorizontal } = node.style;
    const overrides = [...new Set(node.characterStyleOverrides)];
    const parts = overrides.flatMap((id) => node.styleOverrideTable?.[id] ?? []);
    const styles = [node.style, ...parts];
    const setOn = (key: "textDecoration" | "fontVariantPosition", off: string) =>
      styles.map((style) => style[key]).find((value) => value && value !== off);
    const flags = Object.assign({}, ...styles.map((style) => style.opentypeFlags));
    out.style = {
      textAutoResize,
      leadingTrim,
      textAlignHorizontal,
      textDecoration: setOn("textDecoration", "NONE"),
      fontVariantPosition: setOn("fontVariantPosition", "NORMAL"),
    };
    if (Object.keys(flags).length > 0) out.style.opentypeFlags = flags;
    if (parts.some((part) => mayBeRecut(part, node.style))) out.style.mixedCuts = true;
  }
  if (node.type === "TEXT") out.lines = textLines(node);
  if (node.layoutMode) out.layoutMode = node.layoutMode;
  if (node.primaryAxisSizingMode) out.primaryAxisSizingMode = node.primaryAxisSizingMode;
  if (node.counterAxisSizingMode) out.counterAxisSizingMode = node.counterAxisSizingMode;
  if (node.layoutSizingHorizontal) out.layoutSizingHorizontal = node.layoutSizingHorizontal;
  if (node.paddingLeft) out.paddingLeft = node.paddingLeft;
  if (node.paddingRight) out.paddingRight = node.paddingRight;
  if (node.children) out.children = node.children.map(pruneTree);
  return out;
}
