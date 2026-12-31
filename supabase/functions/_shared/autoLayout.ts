// Figma auto layout as stacks (auto layout program, Phase 2).
//
// An auto layout frame already says which layers travel together, in which
// direction, with what gap and which way they grow, and how its own frame
// behaves: padding, wrapping, Fixed, Hug or Fill on each side, and clipping.
// This module reads that from the tree the walk just imported and proposes a
// stack for every frame D4 lets through (docs/design/auto-layout/PROMPT.md).
// It proposes in Figma's own numbers; it never measures. The server has no
// fonts, and a stack places its children by their measured extents, so the
// browser settles each proposal and keeps it only when nothing moves
// (src/lib/figma/importGroups.ts). A client that ignores the proposals lands
// the fields exactly as before.
//
// Pure: the tree and the walk's fields in, proposals and issues out. The
// fields are not changed here. D3 (auto width and auto height text in a
// stack becomes Free) rides on the proposal and is applied by the browser
// only to a stack it keeps.

import {
  aroundChildren,
  splitsForSize,
  transformOf,
  turnOf,
  type FigmaNode,
  type ImportWarning,
  type SuggestedField,
} from "./extract.ts";
import { IDENTITY, type Matrix } from "./figmaVector.ts";

/** One child of a proposed stack: a field by the Figma node it came from,
 * or a stack proposed before it. Mirrors ImportedGroupChild in
 * src/lib/types.ts. */
export type ImportedGroupChild =
  | {
      nodeId: string;
      /** D3: auto width or auto height text in Figma, which lands Free once
       * the stack is kept. */
      textSizing?: "free";
      /** A LINE, which Figma gives no room in an auto layout: the side of its
       * path it paints on. */
      line?: "above" | "below";
    }
  | {
      groupId: string;
      /** Fill container across this stack: its length there follows this
       * stack's. */
      fill?: true;
    };

/** A stack an import proposes, in LayoutGroup's terms with its children by
 * Figma node. Its x, y and crossSize describe the whole frame, padding
 * included. Mirrors ImportedLayoutGroup in src/lib/types.ts. */
export interface ImportedLayoutGroup {
  id: string;
  name: string;
  mode: "stack";
  direction: "vertical" | "horizontal";
  gap: number;
  anchor: "start" | "center" | "end";
  align: "start" | "center" | "end";
  x: number;
  y: number;
  crossSize: number;
  wrap?: boolean;
  lineGap?: number;
  mainSize?: number;
  hugCross?: boolean;
  padding?: { top: number; right: number; bottom: number; left: number };
  clip?: boolean;
  children: ImportedGroupChild[];
  /** Where Figma drew the frame, which a length that hugs doesn't say, and
   * how thick the lines of one that wraps are: the browser fits the settings
   * to it. Never stored. */
  frame?: Box & { line?: number };
  /** The Figma frame it came from. */
  sourceNodeId: string;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const STACKABLE = new Set(["FRAME", "COMPONENT", "INSTANCE"]);
const AUTO_WIDTH = new Set(["WIDTH_AND_HEIGHT", "HEIGHT"]);

const px = (v: number) => Math.round(v * 100) / 100;

const visible = (n: FigmaNode) => n.visible !== false;

/** Children the auto layout places. */
const flowKids = (n: FigmaNode): FigmaNode[] =>
  (n.children ?? []).filter((c) => visible(c) && c.layoutPositioning !== "ABSOLUTE");

/** Whether a frame draws anything of its own: a visible fill, stroke or
 * effect. */
export const paints = (n: FigmaNode): boolean =>
  (n.fills ?? []).some(
    (f) =>
      f.visible !== false && (f.opacity ?? 1) > 0 && (f.type !== "SOLID" || (f.color?.a ?? 1) > 0),
  ) ||
  ((n.strokes ?? []).some((s) => s.visible !== false) && (n.strokeWeight ?? 1) > 0) ||
  (n.effects ?? []).some((e) => e.visible !== false);

/** Whether a node hugs its content along one axis. */
function hugs(n: FigmaNode, axis: "horizontal" | "vertical"): boolean {
  const sizing = axis === "horizontal" ? n.layoutSizingHorizontal : n.layoutSizingVertical;
  if (sizing) return sizing === "HUG";
  const main = n.layoutMode === (axis === "horizontal" ? "HORIZONTAL" : "VERTICAL");
  return main ? n.primaryAxisSizingMode !== "FIXED" : n.counterAxisSizingMode !== "FIXED";
}

const rotated = (n: FigmaNode, f?: SuggestedField): boolean =>
  f?.rotation !== undefined ||
  transformOf(n).rotation !== undefined ||
  // A mirror is a transform too.
  (n.relativeTransform !== undefined && n.relativeTransform[0][0] < 0);

const fromMin = (v: string | undefined): "start" | "center" | "end" =>
  v === "CENTER" ? "center" : v === "MAX" ? "end" : "start";

/** The edge a hugging stack holds while it grows: what its auto layout
 * parent says, when one places it, otherwise its constraint. */
function hugAnchor(
  n: FigmaNode,
  parent: FigmaNode | undefined,
  direction: "horizontal" | "vertical",
): "start" | "center" | "end" {
  if (
    parent &&
    (parent.layoutMode === "HORIZONTAL" || parent.layoutMode === "VERTICAL") &&
    n.layoutPositioning !== "ABSOLUTE"
  ) {
    const sameAxis = (parent.layoutMode === "HORIZONTAL") === (direction === "horizontal");
    if (!sameAxis) return fromMin(parent.counterAxisAlignItems);
    if (parent.primaryAxisAlignItems === "SPACE_BETWEEN") {
      const kids = flowKids(parent);
      const i = kids.indexOf(n);
      return i <= 0 ? "start" : i === kids.length - 1 ? "end" : "center";
    }
    return fromMin(parent.primaryAxisAlignItems);
  }
  const c = direction === "horizontal" ? n.constraints?.horizontal : n.constraints?.vertical;
  if (c === "CENTER") return "center";
  if (c === "RIGHT" || c === "BOTTOM") return "end";
  return "start";
}

/** The stacks the frame's auto layout proposes, innermost first, and the
 * issues for frames that were one rule away from being one. Template mode:
 * the imported frame is the canvas and never a stack; elements mode: the
 * pasted node can be one. */
export function proposeStacks(
  root: FigmaNode,
  fields: SuggestedField[],
  mode: "template" | "elements" = "template",
): { groups: ImportedLayoutGroup[]; warnings: ImportWarning[] } {
  const frame = root.absoluteBoundingBox;
  if (!frame) return { groups: [], warnings: [] };
  const groups: ImportedLayoutGroup[] = [];
  const warnings: ImportWarning[] = [];

  const fieldBySource = new Map<string, SuggestedField[]>();
  for (const f of fields) {
    const list = fieldBySource.get(f.sourceNodeId) ?? [];
    list.push(f);
    fieldBySource.set(f.sourceNodeId, list);
  }
  const subtreeCount = new Map<string, number>();
  const count = (n: FigmaNode): number => {
    let total = fieldBySource.get(n.id)?.length ?? 0;
    for (const c of n.children ?? []) total += count(c);
    subtreeCount.set(n.id, total);
    return total;
  };
  count(root);

  const stackOf = new Map<string, ImportedLayoutGroup>();
  /** Frames that would be stacks if their boxes landed with their text. */
  const heldBack = new Set<string>();
  const relBox = (n: FigmaNode): Box | null => {
    const b = n.absoluteBoundingBox;
    return b ? { x: b.x - frame.x, y: b.y - frame.y, width: b.width, height: b.height } : null;
  };

  const consider = (n: FigmaNode, parent: FigmaNode | undefined, around: Matrix) => {
    if (!STACKABLE.has(n.type) || !visible(n)) return;
    if (n.layoutMode !== "HORIZONTAL" && n.layoutMode !== "VERTICAL") return;
    // Silent: not a row or column of layers a designer would call a stack.
    if (mode === "template" && n === root) return;
    if (fieldBySource.has(n.id)) return;
    if (n.primaryAxisAlignItems === "SPACE_BETWEEN") return;
    // A stack lays its layers out upright.
    if (rotated(n) || turnOf(around) !== undefined) return;
    const kids = flowKids(n);
    if (kids.length < 2) return;
    const box = relBox(n);
    if (!box) return;

    const direction = n.layoutMode === "HORIZONTAL" ? "horizontal" : "vertical";
    const vertical = direction === "vertical";
    const fixedMain = !hugs(n, direction);
    const hugCross = hugs(n, vertical ? "horizontal" : "vertical");
    // A stack wraps at a fixed length.
    const wrap = n.layoutWrap === "WRAP" && fixedMain;
    const failures: string[] = [];
    // Children that land as more than one element only because a filled box
    // lands apart from its text.
    const apart: string[] = [];
    if (paints(n))
      failures.push(
        "this auto layout paints a fill, stroke or shadow of its own, so its layers keep fixed positions.",
      );

    const padding = {
      top: px(n.paddingTop ?? 0),
      right: px(n.paddingRight ?? 0),
      bottom: px(n.paddingBottom ?? 0),
      left: px(n.paddingLeft ?? 0),
    };
    const across = (b: Box) => (vertical ? b.width : b.height);
    // The length across it that a child can fill.
    const inside =
      across(box) - (vertical ? padding.left + padding.right : padding.top + padding.bottom);
    const placed: Array<{ child: ImportedGroupChild; box: Box }> = [];
    for (const c of kids) {
      const name = `"${c.name}"`;
      if (c.layoutGrow === 1) {
        failures.push(`${name} fills this auto layout, so its layers keep fixed positions.`);
        continue;
      }
      const own = fieldBySource.get(c.id);
      if (rotated(c, own?.[0])) {
        failures.push(`${name} is rotated, so this auto layout keeps fixed positions.`);
        continue;
      }
      const nested = stackOf.get(c.id);
      if (nested) {
        const b = relBox(c);
        if (!b) continue;
        const sizing = vertical ? c.layoutSizingHorizontal : c.layoutSizingVertical;
        // A frame that hugs across has no length to fill, in one that wraps
        // Figma fills the line, which has no number here, and a minimum or
        // maximum size can hold the child off the frame's length. It keeps
        // the length it was drawn at.
        const fill = sizing === "FILL" && !hugCross && !wrap && Math.abs(across(b) - inside) < 1;
        placed.push({
          child: fill ? { groupId: nested.id, fill } : { groupId: nested.id },
          box: b,
        });
        continue;
      }
      const total = subtreeCount.get(c.id) ?? 0;
      if (total > 1) {
        (splitsForSize(c) || heldBack.has(c.id) ? apart : failures).push(
          `${name} imports as more than one element, so this auto layout keeps fixed positions.`,
        );
        continue;
      }
      if (total === 0 || own?.length !== 1) {
        failures.push(
          `${name} doesn't import as an element of its own, so this auto layout keeps fixed positions.`,
        );
        continue;
      }
      const f = own[0];
      const free =
        (f.type === "text" || f.type === "multiline") &&
        !f.plateColor &&
        c.type === "TEXT" &&
        AUTO_WIDTH.has(c.style?.textAutoResize ?? "");
      const isLine = c.type === "LINE";
      const [, , , down] = aroundChildren(c, aroundChildren(n, around));
      placed.push({
        child: {
          nodeId: c.id,
          ...(free && { textSizing: "free" as const }),
          ...(isLine && { line: down < 0 ? ("below" as const) : ("above" as const) }),
        },
        // A line is in the order its path is: a thick one can paint past a
        // thin one before it.
        box: (isLine && relBox(c)) || { x: f.x, y: f.y, width: f.width, height: f.height },
      });
    }

    if (failures.length || apart.length) {
      // Only a near miss is worth a line: a frame several rules away from
      // a stack is a container, as most auto layout in a real design is.
      // Boxes that land apart from their text are one rule between them,
      // named when nothing else is in the way.
      if (!failures.length) heldBack.add(n.id);
      const issue =
        failures[0] ??
        (apart.length === 1
          ? apart[0]
          : `${apart.length} of its layers import as more than one element, so this auto layout keeps fixed positions.`);
      if (failures.length <= 1) {
        warnings.push({ layer: n.name, nodeId: n.id, issue, severity: "info" });
      }
      return;
    }

    // Lines run in Figma's own order, which position along the stack alone
    // would mix up.
    if (!wrap) {
      // To the hundredth, as a field's place is: a LINE's path is as Figma sent
      // it, which can be a hair past the layer that follows it.
      const lead = (b: Box) => px(vertical ? b.y : b.x);
      // With no gap it starts where that layer does. Figma gives it no room
      // along the stack, so it comes first, flipped or not.
      const room = (b: Box) => Number(px(vertical ? b.height : b.width) > 0);
      placed.sort((a, b) => lead(a.box) - lead(b.box) || room(a.box) - room(b.box));
    }
    const anchor = fixedMain ? fromMin(n.primaryAxisAlignItems) : hugAnchor(n, parent, direction);
    const start = vertical ? box.y : box.x;
    const length = vertical ? box.height : box.width;
    const main =
      anchor === "start" ? start : anchor === "end" ? start + length : start + length / 2;
    const line = Math.max(...kids.flatMap((c) => relBox(c) ?? []).map(across));

    if (n.counterAxisAlignItems === "BASELINE") {
      warnings.push({
        layer: n.name,
        nodeId: n.id,
        issue: "this auto layout aligns to the baseline, which imports as top.",
        severity: "info",
      });
    }
    const group: ImportedLayoutGroup = {
      id: crypto.randomUUID(),
      name: n.name,
      mode: "stack",
      direction,
      gap: px(n.itemSpacing ?? 0),
      anchor,
      align: fromMin(n.counterAxisAlignItems),
      x: px(vertical ? box.x : main),
      y: px(vertical ? main : box.y),
      crossSize: px(vertical ? box.width : box.height),
      // Figma keeps the line gap equal to the gap until it has its own.
      ...(wrap ? { wrap, lineGap: px(n.counterAxisSpacing ?? n.itemSpacing ?? 0) } : {}),
      ...(fixedMain ? { mainSize: px(length) } : {}),
      ...(hugCross ? { hugCross } : {}),
      ...(Object.values(padding).some((v) => v > 0) ? { padding } : {}),
      ...(n.clipsContent ? { clip: true } : {}),
      children: placed.map((p) => p.child),
      frame: {
        x: px(box.x),
        y: px(box.y),
        width: px(box.width),
        height: px(box.height),
        ...(wrap ? { line: px(line) } : {}),
      },
      sourceNodeId: n.id,
    };
    stackOf.set(n.id, group);
    groups.push(group);
  };

  // Innermost first, so a frame can take a nested stack as one child.
  const visit = (n: FigmaNode, parent: FigmaNode | undefined, around: Matrix) => {
    if (!visible(n)) return;
    const inside = aroundChildren(n, around);
    for (const c of n.children ?? []) visit(c, n, inside);
    consider(n, parent, around);
  };
  visit(root, undefined, IDENTITY);
  return { groups, warnings };
}
