// The stacks a Figma import proposes, landed (auto layout, Phase 2).
//
// The import reads auto layout into proposed stacks whose children name
// Figma nodes (supabase/functions/_shared/autoLayout.ts). It can't measure
// text, and a stack places its children by their measured extents, so the
// browser settles each one here, once the faces are in: it lays the
// template out with the stack and keeps it only when nothing moves further
// than Shift A moves without asking. Three readings are tried in turn:
// Figma's own settings; the same settings with their numbers fitted to what
// paints (./fitStack.ts); and a plain stack around the painted extents,
// keeping Figma's direction, order and anchor edge. When none of them holds
// still the stack is dropped, the layers keep their fixed positions, and one
// line says so. A stack that holds a dropped one is dropped with it, and the
// stacks it held are tried on their own.
//
// Pure: fields and proposals in, fields and groups out.

import type {
  BrandKit,
  ImportedLayoutGroup,
  ImportIssue,
  LayoutGroup,
  TemplateField,
} from "../types";
import { groupChildRef, parseGroupChildRef } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { computeLayout, type LayoutResult, type Rect } from "../render/layout";
import { asksBeforeStacking, inferAlign, memberExtents } from "../templates/stackShift";
import { STACK_FRAME_CLEARED, syncFills, withPatch } from "../templates/stackSizing";
import { resolveFieldStyle } from "../brand/resolveStyle";
import { fitStacks } from "./fitStack";

/** A proposal with its children as the landing's own refs. */
export interface ResolvedStack {
  group: LayoutGroup;
  source: ImportedLayoutGroup;
  /** Fields that land Free once the stack is kept (D3). */
  freeIds: string[];
  /** Fields that are a line in Figma, each with the side of its path it
   * paints on. */
  lines: Array<{ id: string; side: "above" | "below" }>;
}

/** Settings a tree of stacks holds still with: how far the furthest layer that
 * isn't a line goes, and whether one of them leaves the canvas. */
interface Held {
  groups: LayoutGroup[];
  moved: number;
  overflows: boolean;
}

/** Whether `a` is the better of the two. One that stays on the canvas always is. */
const movesLess = (a: Held, b: Held): boolean =>
  a.overflows === b.overflows ? a.moved < b.moved : b.overflows;

/** Each proposal's children as fieldKeys (`{ nodeId }`, through the one
 * landed field that came from that node) and `group:<id>` refs. A proposal
 * with a child that doesn't resolve is dropped, and so is every proposal
 * that holds it. */
export function resolveImportedGroups(
  proposed: ImportedLayoutGroup[] | undefined,
  landed: TemplateField[],
): { stacks: ResolvedStack[]; dropped: ImportedLayoutGroup[] } {
  if (!proposed?.length) return { stacks: [], dropped: [] };
  const bySource = new Map<string, TemplateField[]>();
  for (const f of landed) {
    if (!f.sourceNodeId) continue;
    bySource.set(f.sourceNodeId, [...(bySource.get(f.sourceNodeId) ?? []), f]);
  }
  const ids = new Set(proposed.map((p) => p.id));
  const bad = new Set<string>();
  for (const p of proposed) {
    const ok = p.children.every((c) =>
      "groupId" in c ? ids.has(c.groupId) : bySource.get(c.nodeId)?.length === 1,
    );
    if (!ok || p.children.length < 2) bad.add(p.id);
  }
  // A stack that holds a dropped one goes too, all the way up.
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of proposed) {
      if (bad.has(p.id)) continue;
      if (p.children.some((c) => "groupId" in c && bad.has(c.groupId))) {
        bad.add(p.id);
        grew = true;
      }
    }
  }
  const stacks: ResolvedStack[] = [];
  for (const p of proposed) {
    if (bad.has(p.id)) continue;
    const freeIds: string[] = [];
    const lines: ResolvedStack["lines"] = [];
    const children = p.children.map((c) => {
      if ("groupId" in c) return groupChildRef(c.groupId);
      const f = bySource.get(c.nodeId)![0];
      if (c.textSizing === "free") freeIds.push(f.id);
      if (c.line) lines.push({ id: f.id, side: c.line });
      return f.fieldKey;
    });
    const fill = p.children.flatMap((c) =>
      "groupId" in c && c.fill ? [groupChildRef(c.groupId)] : [],
    );
    const { sourceNodeId: _source, frame: _frame, children: _children, ...rest } = p;
    const group: LayoutGroup = { ...rest, children, ...(fill.length ? { fill } : {}) };
    stacks.push({ group, source: p, freeIds, lines });
  }
  return { stacks, dropped: proposed.filter((p) => bad.has(p.id)) };
}

/** Proposals moved by (dx, dy): a pasted layer lands where it was dropped,
 * and its stacks with it. */
export function offsetImportedGroups(
  groups: ImportedLayoutGroup[] | undefined,
  dx: number,
  dy: number,
): ImportedLayoutGroup[] | undefined {
  return groups?.map((g) => ({
    ...g,
    x: g.x + dx,
    y: g.y + dy,
    ...(g.frame ? { frame: { ...g.frame, x: g.frame.x + dx, y: g.frame.y + dy } } : {}),
  }));
}

/** A stack's children re-pointed at the keys its fields landed with: the
 * builder re-keys an import against the draft it lands in. Matched by
 * field id, which landing keeps. */
export function rekeyGroups(
  groups: LayoutGroup[],
  before: TemplateField[],
  after: TemplateField[],
): LayoutGroup[] {
  const idByKey = new Map(before.map((f) => [f.fieldKey, f.id]));
  const keyById = new Map(after.map((f) => [f.id, f.fieldKey]));
  return groups.map((g) => ({
    ...g,
    children: g.children.map((ref) => {
      if (parseGroupChildRef(ref) !== null) return ref;
      const id = idByKey.get(ref);
      return (id && keyById.get(id)) ?? ref;
    }),
  }));
}

/** What the import says when it couldn't keep an auto layout. */
export const STACK_MOVED_ISSUE =
  "this auto layout would move its layers once imported, so they keep fixed positions.";

export interface SettleOptions {
  kit: BrandKit | null;
  measure: LineMeasurer;
  canvasWidth: number;
  canvasHeight: number;
  /** Families that can't be drawn here. Their text stays baked in the
   * background until the font arrives, so a stack holding it is measured
   * in nothing real and stays as fixed positions. */
  missingFonts?: string[];
}

/** The stacks worth keeping, settled. Returns the fields with D3's Free
 * applied to the kept stacks' text, the kept stacks as LayoutGroups
 * (innermost first, children as the fields' keys), and a line for each
 * stack that would have moved something. */
export function settleImportedGroups(
  fields: TemplateField[],
  stacks: ResolvedStack[],
  opts: SettleOptions,
): { fields: TemplateField[]; groups: LayoutGroup[]; issues: ImportIssue[] } {
  if (!stacks.length) return { fields, groups: [], issues: [] };
  const byId = new Map(stacks.map((s) => [s.group.id, s]));
  const nestedIds = new Set(
    stacks.flatMap((s) => s.group.children.map(parseGroupChildRef).filter((x) => x !== null)),
  );
  const byKey = new Map(fields.map((f) => [f.fieldKey, f]));
  let current = fields;
  const kept: LayoutGroup[] = [];
  const issues: ImportIssue[] = [];

  const layout = (fs: TemplateField[], groups: LayoutGroup[]): LayoutResult =>
    computeLayout(
      {
        fields: fs,
        layoutGroups: groups,
        canvasWidth: opts.canvasWidth,
        canvasHeight: opts.canvasHeight,
      },
      {},
      opts.kit,
      opts.measure,
    );

  /** The stack and every stack inside it, innermost first. */
  const treeOf = (root: ResolvedStack): ResolvedStack[] => {
    const out: ResolvedStack[] = [];
    const walk = (s: ResolvedStack) => {
      for (const ref of s.group.children) {
        const id = parseGroupChildRef(ref);
        const nested = id !== null ? byId.get(id) : undefined;
        if (nested) walk(nested);
      }
      out.push(s);
    };
    walk(root);
    return out;
  };

  const lineIds = new Set(stacks.flatMap((s) => s.lines.map((l) => l.id)));
  /** The lines read with their path in the middle of them, and how far below
   * where each paints that is, as a share of its thickness (`settle`). */
  let lower = new Map<string, number>();

  /** Where each field of the tree paints without it: the extent a stack in
   * its own stack's direction places (memberExtents), at rest. */
  const restingExtent = (f: TemplateField, vertical: boolean): Rect => {
    const ext = memberExtents(f, opts.kit, opts.measure);
    const at = vertical ? ext.v : ext.h;
    return { ...at, y: at.y + at.height * (lower.get(f.id) ?? 0) };
  };

  /** What laying the tree out as `groups` does: the furthest any corner of
   * its fields travels, the same for all but its lines (`moved`), and whether
   * one of its stacks leaves the canvas. */
  const tryOut = (tree: ResolvedStack[], groups: LayoutGroup[], trial: TemplateField[]) => {
    const after = layout(trial, [...kept, ...groups]);
    const overflows = groups.some((g) => after.groupRects.get(g.id)?.overflows);
    let shift = 0;
    let moved = 0;
    for (const s of tree) {
      const vertical = s.group.direction === "vertical";
      for (const ref of s.group.children) {
        if (parseGroupChildRef(ref) !== null) continue;
        const f = byKey.get(ref);
        const placed = f && after.fieldRects.get(f.id);
        if (!f || !placed) return { shift: Infinity, moved: Infinity, overflows };
        const from = restingExtent(f, vertical);
        const by = Math.max(
          Math.abs(from.x - placed.x),
          Math.abs(from.y - placed.y),
          Math.abs(from.x + from.width - (placed.x + placed.width)),
          Math.abs(from.y + from.height - (placed.y + placed.height)),
        );
        shift = Math.max(shift, by);
        if (!lineIds.has(f.id)) moved = Math.max(moved, by);
      }
    }
    return { shift, moved: Math.round(moved * 100) / 100, overflows };
  };

  /** Figma's settings fitted to what the tree's fields paint. Nothing when
   * the function that proposed them didn't send where the frames sit. */
  const fittedTree = (tree: ResolvedStack[]): LayoutGroup[] | undefined => {
    const frames = tree.flatMap((s) =>
      s.source.frame ? [{ group: s.group, frame: s.source.frame }] : [],
    );
    if (frames.length < tree.length) return undefined;
    return fitStacks(frames, (ref, vertical) => restingExtent(byKey.get(ref)!, vertical));
  };

  /** A plain stack around where the tree's fields paint: the gap between
   * them, the cross span they share and the alignment they line up on,
   * with Figma's direction, order and anchor edge kept. */
  const derivedTree = (tree: ResolvedStack[]): LayoutGroup[] => {
    const spans = new Map<string, Rect>();
    const out: LayoutGroup[] = [];
    for (const s of tree) {
      const g = s.group;
      const vertical = g.direction === "vertical";
      const extents = g.children.map((ref) => {
        const nested = parseGroupChildRef(ref);
        if (nested !== null) return spans.get(nested)!;
        return restingExtent(byKey.get(ref)!, vertical);
      });
      const lead = (e: Rect) => (vertical ? e.y : e.x);
      const trail = (e: Rect) => (vertical ? e.y + e.height : e.x + e.width);
      const crossA = (e: Rect) => (vertical ? e.x : e.y);
      const crossB = (e: Rect) => (vertical ? e.x + e.width : e.y + e.height);
      const gaps = extents.slice(1).map((e, i) => lead(e) - trail(extents[i]));
      const gap = Math.round(gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length));
      const first = lead(extents[0]);
      const last = trail(extents[extents.length - 1]);
      const main = g.anchor === "start" ? first : g.anchor === "end" ? last : (first + last) / 2;
      const crossStart = Math.min(...extents.map(crossA));
      const crossEnd = Math.max(...extents.map(crossB));
      out.push(
        withPatch(g, {
          ...STACK_FRAME_CLEARED,
          gap,
          align: inferAlign(extents, vertical),
          x: vertical ? crossStart : main,
          y: vertical ? main : crossStart,
          crossSize: Math.round(crossEnd - crossStart),
        }),
      );
      spans.set(g.id, {
        x: vertical ? crossStart : first,
        y: vertical ? first : crossStart,
        width: vertical ? crossEnd - crossStart : last - first,
        height: vertical ? last - first : crossEnd - crossStart,
      });
    }
    return out;
  };

  const missing = new Set(opts.missingFonts ?? []);
  const unmeasurable = (tree: ResolvedStack[]) =>
    tree.some((s) =>
      s.group.children.some((ref) => {
        const f = byKey.get(ref);
        const family = f && resolveFieldStyle(f, opts.kit).fontFamily;
        return !!family && missing.has(family);
      }),
    );

  const settle = (root: ResolvedStack) => {
    const tree = treeOf(root);
    // Said already: the import names the missing fonts.
    if (unmeasurable(tree)) return;
    const free = new Set(tree.flatMap((s) => s.freeIds));
    const trial = current.map((f) => (free.has(f.id) ? { ...f, textSizing: "free" as const } : f));
    const held = (centered: ResolvedStack[]): Held | undefined => {
      lower = new Map(
        centered.flatMap((s) => s.lines.map((l) => [l.id, l.side === "above" ? 0.5 : -0.5])),
      );
      const fitted = fittedTree(tree);
      // A row drawn on one line holds still whatever its line gap is, so the
      // gap comes from the fit in Figma's own numbers too.
      const figmas = syncFills(
        tree.map(({ group: g }, i) =>
          g.wrap && fitted ? { ...g, lineGap: fitted[i].lineGap } : g,
        ),
      );
      // The first reading that holds still, or failing that the first that
      // does it with its frame off the canvas: the builder flags such a stack,
      // and every check reads its text as too long.
      let settled: Held | undefined;
      for (const groups of [figmas, fitted, derivedTree(tree)]) {
        if (!groups) continue;
        const { shift, moved, overflows } = tryOut(tree, groups, trial);
        if (asksBeforeStacking(shift)) continue;
        if (!overflows) return { groups, moved, overflows };
        settled ??= { groups, moved, overflows };
      }
      return settled;
    };
    // Figma gives a line no room in an auto layout and paints it on one side of
    // its path. A stack gives it its thickness, so in most rows, and between two
    // layers of a column, its path ends up in the middle of it. On the edge a
    // row lines up on, or at the end of a column, it can stay where it paints.
    // The tree is read with its lines where they paint, then with that path in
    // the middle of those in its rows, then of all of them. The first of these
    // that moves the other layers least is kept.
    const lined = tree.filter((s) => s.lines.length);
    const rows = lined.filter((s) => s.group.direction === "horizontal");
    let settled: Held | undefined;
    for (const centered of lined.length ? [[], rows, lined] : [[]]) {
      const found = held(centered);
      if (found && (!settled || movesLess(found, settled))) settled = found;
      if (settled && !settled.moved && !settled.overflows) break;
    }
    if (settled) {
      current = trial;
      kept.push(...settled.groups);
      return;
    }
    issues.push({
      layer: root.source.name,
      nodeId: root.source.sourceNodeId,
      issue: STACK_MOVED_ISSUE,
      severity: "info",
    });
    // The stacks it held may still stand on their own.
    for (const ref of root.group.children) {
      const id = parseGroupChildRef(ref);
      const nested = id !== null ? byId.get(id) : undefined;
      if (nested) settle(nested);
    }
  };

  for (const s of stacks) if (!nestedIds.has(s.group.id)) settle(s);
  // Innermost first, the order the proposals came in.
  const order = new Map(stacks.map((s, i) => [s.group.id, i]));
  kept.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return { fields: current, groups: kept, issues };
}

/** The notice's count of the auto layouts an import kept. */
export function keptStacksNote(groups: LayoutGroup[] | undefined): string {
  const n = groups?.length ?? 0;
  if (!n) return "";
  return n === 1 ? " 1 auto layout kept." : ` ${n} auto layouts kept.`;
}
