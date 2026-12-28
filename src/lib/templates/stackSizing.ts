// The Auto layout panel's rules for a stack's frame (docs/design/auto-layout/
// PANEL.md): how its width and height read as Fixed, Hug or Fill, and what
// each choice, the alignment grid, Wrap and a change of flow write. Every
// change holds the frame where the layout last drew it, so switching between
// Fixed and Hug or turning Wrap on leaves a top-level frame where it was.
// Picking a cell moves content inside a fixed frame (that is its job), a
// nested stack that changes size moves its siblings, as in Figma, and text
// Shrink text to fit was shrinking grows back once the stack wraps.
//
// Fill is held by the parent stack (`LayoutGroup.fill`), since TemplateField
// is frozen, and the renderer never reads it: `syncFills` writes each Fill
// child's length from its parent's whenever a stack changes.

import type { GroupAxisPoint, GroupPadding, LayoutGroup } from "@/lib/types";
import { groupChildRef, isFreeGroup, parseGroupChildRef } from "@/lib/types";
import { axisOffset, axisPadOf, type Rect } from "@/lib/render/layout";

export type Axis = "width" | "height";
export type Sizing = "fixed" | "hug" | "fill";
export type Flow = "free" | "vertical" | "horizontal";

export const mainAxisOf = (g: Pick<LayoutGroup, "direction">): Axis =>
  g.direction === "vertical" ? "height" : "width";
export const crossAxisOf = (g: Pick<LayoutGroup, "direction">): Axis =>
  g.direction === "vertical" ? "width" : "height";

const lengthOn = (r: Rect, axis: Axis): number => (axis === "width" ? r.width : r.height);

export const flowOf = (g: LayoutGroup): Flow => (isFreeGroup(g) ? "free" : g.direction);

/** The stack that lists this group among its children, if one does. Its
 * children are placed by it, so their own x and y go unread. */
export function parentStackOf(groups: LayoutGroup[], id: string): LayoutGroup | undefined {
  const ref = groupChildRef(id);
  return groups.find((g) => !isFreeGroup(g) && g.children.includes(ref));
}

/** Fill is offered only across the stack that holds it. Fill along the
 * parent's own direction (Figma's grow) is left out. */
export const canFill = (axis: Axis, parent: LayoutGroup | undefined): boolean =>
  parent !== undefined && !isFreeGroup(parent) && crossAxisOf(parent) === axis;

/** How a stack's length along `axis` behaves: its main axis hugs unless
 * `mainSize` fixes it, its cross axis is fixed unless `hugCross` is on, and
 * either is Fill when the parent lists it there. */
export function sizingOf(group: LayoutGroup, axis: Axis, parent?: LayoutGroup): Sizing {
  if (parent && canFill(axis, parent) && parent.fill?.includes(groupChildRef(group.id))) {
    return "fill";
  }
  if (axis === mainAxisOf(group)) return Number.isFinite(group.mainSize) ? "fixed" : "hug";
  return group.hugCross ? "hug" : "fixed";
}

/** The frame as the layout last drew it, or as authored when it hasn't been. */
export function frameOf(g: LayoutGroup, rects: ReadonlyMap<string, Rect>): Rect {
  const drawn = rects.get(g.id);
  if (drawn) return drawn;
  const main = Number.isFinite(g.mainSize) ? (g.mainSize as number) : 0;
  const start = axisOffset(g.anchor, main, 0);
  return g.direction === "vertical"
    ? { x: g.x, y: g.y - start, width: g.crossSize, height: main }
    : { x: g.x - start, y: g.y, width: main, height: g.crossSize };
}

/** The x, y and crossSize that put a stack's frame exactly at `frame`: the
 * cross start, and the anchor's point along the main axis. The cross box
 * becomes the frame itself, so a frame that hugs across sits there whatever
 * its alignment says. A stack inside a stack is placed by its parent, so
 * these go unread there. */
export function holdStill(
  g: Pick<LayoutGroup, "direction" | "anchor">,
  frame: Rect,
): Pick<LayoutGroup, "x" | "y" | "crossSize"> {
  const vertical = g.direction === "vertical";
  const mainStart = vertical ? frame.y : frame.x;
  const point = mainStart + axisOffset(g.anchor, vertical ? frame.height : frame.width, 0);
  return vertical
    ? { x: frame.x, y: point, crossSize: frame.width }
    : { x: point, y: frame.y, crossSize: frame.height };
}

/** A group with a patch applied and the keys it clears taken out, so a stack
 * without a property never carries it, even as undefined. */
export function withPatch(g: LayoutGroup, patch: Partial<LayoutGroup>): LayoutGroup {
  const next = { ...g, ...patch } as Record<string, unknown>;
  for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
  return next as unknown as LayoutGroup;
}

/** A Fixed, Hug or Fill choice from the menu, or a length typed into the
 * field (Fixed at that length), for one stack's width or height. */
export function setSizing(
  groups: LayoutGroup[],
  id: string,
  axis: Axis,
  to: Sizing | number,
  rects: ReadonlyMap<string, Rect>,
): LayoutGroup[] {
  const g = groups.find((x) => x.id === id);
  if (!g || isFreeGroup(g)) return groups;
  if (typeof to === "number" && !(Number.isFinite(to) && to >= 0)) return groups;
  const parent = parentStackOf(groups, id);
  if (to === "fill" && !canFill(axis, parent)) return groups;
  const ref = groupChildRef(id);
  const frame = frameOf(g, rects);
  const patches = new Map<string, Partial<LayoutGroup>>();
  const patch = (gid: string, p: Partial<LayoutGroup>) =>
    patches.set(gid, { ...patches.get(gid), ...p });

  if (parent && sizingOf(g, axis, parent) === "fill" && to !== "fill") {
    const rest = (parent.fill ?? []).filter((r) => r !== ref);
    patch(parent.id, { fill: rest.length ? rest : undefined });
  }
  const main = axis === mainAxisOf(g);
  if (to === "fill") {
    const p = parent as LayoutGroup;
    // Fill inside a stack that hugs that way makes the stack Fixed at its
    // length, as Figma does: a hugging frame has no length to fill.
    if (p.hugCross) patch(p.id, { hugCross: undefined, ...holdStill(p, frameOf(p, rects)) });
    patch(p.id, { fill: [...(p.fill ?? []).filter((r) => r !== ref), ref] });
  } else if (to === "hug") {
    // A stack that wraps needs a fixed length to wrap at, and one that hugs
    // across has nothing for its children to fill.
    if (main) patch(id, { mainSize: undefined, wrap: undefined });
    else patch(id, { hugCross: true, fill: undefined });
  } else {
    const length = to === "fixed" ? lengthOn(frame, axis) : to;
    if (main) patch(id, { mainSize: length });
    else
      patch(id, {
        ...(g.hugCross ? holdStill(g, frame) : {}),
        hugCross: undefined,
        crossSize: length,
      });
  }
  const next = groups.map((x) => {
    const p = patches.get(x.id);
    return p ? withPatch(x, p) : x;
  });
  return syncFills(next);
}

/** Keeps every Fill child at its stack's inner length across, the frame less
 * its padding. Runs after every change to a stack, top-down, so a Fill inside
 * a Fill follows its parent. A ref that no longer names a stack among the
 * children leaves the list (Fill for a field comes later), and so does every
 * ref of a stack that hugs across or has no auto layout. */
export function syncFills(groups: LayoutGroup[]): LayoutGroup[] {
  if (!groups.some((g) => g.fill?.length)) return groups;
  const cur = new Map(groups.map((g) => [g.id, g]));
  for (let pass = 0; pass <= groups.length; pass++) {
    let changed = false;
    for (const id of cur.keys()) {
      const p = cur.get(id) as LayoutGroup;
      if (!p.fill) continue;
      const keep =
        isFreeGroup(p) || p.hugCross
          ? []
          : p.fill.filter((ref, i, all) => {
              if (all.indexOf(ref) !== i || !p.children.includes(ref)) return false;
              const cid = parseGroupChildRef(ref);
              const c = cid === null ? undefined : cur.get(cid);
              return c !== undefined && !isFreeGroup(c);
            });
      if (keep.length !== p.fill.length) {
        cur.set(p.id, withPatch(p, { fill: keep.length ? keep : undefined }));
        changed = true;
      }
      if (!keep.length) continue;
      const pad = axisPadOf(p);
      const inner = Math.max(0, p.crossSize - pad.crossStart - pad.crossEnd);
      const axis = crossAxisOf(p);
      for (const ref of keep) {
        const c = cur.get(parseGroupChildRef(ref) as string) as LayoutGroup;
        if (axis === mainAxisOf(c)) {
          if (c.mainSize !== inner) {
            cur.set(c.id, withPatch(c, { mainSize: inner }));
            changed = true;
          }
        } else if (c.crossSize !== inner || c.hugCross) {
          cur.set(c.id, withPatch(c, { crossSize: inner, hugCross: undefined }));
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return groups.map((g) => cur.get(g.id) ?? g);
}

/** The alignment grid's cell: its row top to bottom and its column left to
 * right. A vertical stack's rows are its anchor and its columns its
 * alignment; a horizontal stack swaps them. */
export function alignmentCellOf(g: LayoutGroup): { row: GroupAxisPoint; col: GroupAxisPoint } {
  return g.direction === "vertical"
    ? { row: g.anchor, col: g.align }
    : { row: g.align, col: g.anchor };
}

/** Picking a cell. The frame holds still and what it holds moves inside it;
 * from then on the cell's point is the one that holds still as content grows. */
export function alignmentPatch(
  g: LayoutGroup,
  row: GroupAxisPoint,
  col: GroupAxisPoint,
  rects: ReadonlyMap<string, Rect>,
): Partial<LayoutGroup> {
  const vertical = g.direction === "vertical";
  const anchor = vertical ? row : col;
  const align = vertical ? col : row;
  if (anchor === g.anchor && align === g.align) return {};
  return { anchor, align, ...holdStill({ direction: g.direction, anchor }, frameOf(g, rects)) };
}

/** Wrap on or off. A stack wraps at a fixed length, so turning it on while
 * the main axis hugs fixes the length where it is, and nothing moves. */
export function wrapPatch(
  g: LayoutGroup,
  on: boolean,
  rects: ReadonlyMap<string, Rect>,
): Partial<LayoutGroup> {
  if (!on) return { wrap: undefined };
  if (Number.isFinite(g.mainSize)) return { wrap: true };
  return { wrap: true, mainSize: lengthOn(frameOf(g, rects), mainAxisOf(g)) };
}

/** Vertical to horizontal or back. The frame keeps its corner and each side
 * keeps its sizing, as in Figma: a width that hugged still hugs. The grid's
 * cell stays where it is, so anchor and alignment trade places. The stack's
 * own Fill list goes, since its cross axis turned. */
export function flipPatch(
  g: LayoutGroup,
  next: "vertical" | "horizontal",
  rects: ReadonlyMap<string, Rect>,
): Partial<LayoutGroup> {
  if (next === g.direction) return {};
  const frame = frameOf(g, rects);
  const width = sizingOf(g, "width");
  const height = sizingOf(g, "height");
  const turned = { direction: next, anchor: g.align, align: g.anchor };
  const mainAxis = mainAxisOf(turned);
  const mainHugs = (mainAxis === "width" ? width : height) === "hug" && !g.wrap;
  const crossHugs = (mainAxis === "width" ? height : width) === "hug";
  return {
    ...turned,
    ...holdStill(turned, frame),
    mainSize: mainHugs ? undefined : lengthOn(frame, mainAxis),
    hugCross: crossHugs || undefined,
    fill: undefined,
  };
}

/** Padding as typed: negatives and non-numbers read as none, and a stack
 * with none on any side carries no padding at all. */
export function paddingPatch(next: GroupPadding): Partial<LayoutGroup> {
  const side = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
  const padding = {
    top: side(next.top),
    right: side(next.right),
    bottom: side(next.bottom),
    left: side(next.left),
  };
  return {
    padding: Object.values(padding).some((v) => v > 0) ? padding : undefined,
  };
}

export const NO_PADDING: GroupPadding = { top: 0, right: 0, bottom: 0, left: 0 };

/** The frame's own settings, cleared: a plain group has none, and a stack
 * derived from where things sit starts without them. */
export const STACK_FRAME_CLEARED: Partial<LayoutGroup> = {
  wrap: undefined,
  lineGap: undefined,
  mainSize: undefined,
  hugCross: undefined,
  padding: undefined,
  clip: undefined,
  fill: undefined,
};
