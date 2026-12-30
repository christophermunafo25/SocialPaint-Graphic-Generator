// Group operations for the Creator: create a group from a selection
// (visually lossless), ungroup back to absolute positions (also lossless),
// and the bookkeeping that keeps LayoutGroup.children references valid as
// fields are renamed and deleted. Pure functions — the builder wires them to
// state; vitest covers them directly.

import type { BrandKit, LayoutGroup, TemplateField } from "@/lib/types";
import { groupChildRef, isFreeGroup, parseGroupChildRef } from "@/lib/types";
import type { LineMeasurer } from "@/lib/render/autoFit";
import {
  groupFieldKeys,
  outermostGroupOf,
  parentGroupOf,
  type LayoutResult,
} from "@/lib/render/layout";
import { newId } from "@/lib/stores/local/db";
import { keepLinesOnEdges, savedBox } from "@/lib/templates/rescale";
import { deriveStackProps, memberExtents, type MemberExtents } from "@/lib/templates/stackShift";
import { holdStill, STACK_FRAME_CLEARED, withPatch } from "@/lib/templates/stackSizing";

export {
  asksBeforeStacking,
  conversionShift,
  newStackShift,
  STACK_ASK_PX,
} from "@/lib/templates/stackShift";

/** Selection entries are field ids OR "group:<id>" refs (the builder keeps
 * both in one selectedIds array). */
export const isGroupSelection = (id: string): boolean => parseGroupChildRef(id) !== null;
export const selectedGroupIds = (selection: string[]): string[] =>
  selection.map(parseGroupChildRef).filter((id): id is string => id !== null);
export const selectedFieldIds = (selection: string[]): string[] =>
  selection.filter((id) => parseGroupChildRef(id) === null);

export interface DeriveInput {
  fields: TemplateField[];
  groups: LayoutGroup[];
  /** Field ids and group ids from the selection. */
  fieldIds: string[];
  groupIds: string[];
  layout: LayoutResult;
  kit: BrandKit | null;
  measure: LineMeasurer;
}

/** Eligible members of the current selection with their visual extents, or
 * null when the selection can't group (fewer than two eligible members, or a
 * field or a group that already sits inside a group: ungroup first).
 * Selected groups nest as children; their computed rects are their extents. */
function selectionMembers(input: DeriveInput): Array<{ ref: string; ext: MemberExtents }> | null {
  const { fields, groups, fieldIds, groupIds, layout, kit, measure } = input;
  const selectedFields = fields.filter((f) => fieldIds.includes(f.id));
  // A field already inside a group can't join another — ungroup first.
  if (selectedFields.some((f) => outermostGroupOf(f.fieldKey, groups))) return null;
  const selectedGroups = groups.filter((g) => groupIds.includes(g.id));
  // Nor can a group that already has a parent: a second parent would claim
  // children the first one places, and the layout would skip them there.
  if (selectedGroups.some((g) => parentGroupOf(g.id, groups))) return null;

  const members: Array<{ ref: string; ext: MemberExtents }> = [
    ...selectedFields.map((f) => ({
      ref: f.fieldKey,
      ext: memberExtents(f, kit, measure),
    })),
    ...selectedGroups.map((g) => {
      const r = layout.groupRects.get(g.id) ?? { x: g.x, y: g.y, width: g.crossSize, height: 0 };
      return { ref: groupChildRef(g.id), ext: { v: r, h: r } };
    }),
  ];
  return members.length < 2 ? null : members;
}

/** Build a PLAIN group from the current selection: pure membership, so it is
 * lossless by construction — nothing about the children changes. Children
 * order by visual position (top-to-bottom, then left-to-right) purely so the
 * field list reads sanely. The inert stack properties stay populated (the
 * type keeps one flat shape) and are re-derived if auto layout is turned on. */
export function deriveFreeGroup(input: DeriveInput): LayoutGroup | null {
  const members = selectionMembers(input);
  if (!members) return null;
  const boxes = members.map((m) => ({ ref: m.ref, extent: m.ext.v }));
  const sorted = [...boxes].sort((a, b) => a.extent.y - b.extent.y || a.extent.x - b.extent.x);
  const left = Math.min(...boxes.map((m) => m.extent.x));
  const right = Math.max(...boxes.map((m) => m.extent.x + m.extent.width));
  return {
    id: newId(),
    name: "Group",
    mode: "free",
    direction: "vertical",
    gap: 0,
    anchor: "start",
    align: "start",
    x: left,
    y: Math.min(...boxes.map((m) => m.extent.y)),
    crossSize: Math.round(right - left),
    children: sorted.map((m) => m.ref),
  };
}

/** Build an auto-layout stack from the current selection so that NOTHING
 * moves at the moment of grouping: direction inferred from the arrangement,
 * order by main-axis position, gap = mean of the current visual gaps, anchor
 * at the first child's start, alignment inferred from which edge the
 * children already share. Refuses a selected plain group as a member — a
 * plain group can't sit inside a stack. */
export function deriveGroup(input: DeriveInput): LayoutGroup | null {
  if (input.groups.some((g) => input.groupIds.includes(g.id) && isFreeGroup(g))) return null;
  const members = selectionMembers(input);
  if (!members) return null;
  return { id: newId(), name: "Group", mode: "stack", ...deriveStackProps(members) };
}

export interface UngroupResult {
  fields: TemplateField[];
  groups: LayoutGroup[];
}

/** Freeze a group's DIRECT child fields at their currently computed rects
 * (text keeps its hugged height — the visual block does not move). Fields
 * under nested groups stay untouched: their own group keeps placing them. */
function freezeChildFields(
  group: LayoutGroup,
  fields: TemplateField[],
  layout: LayoutResult,
): TemplateField[] {
  const placed = fields.map((f) => {
    if (!group.children.includes(f.fieldKey)) return f;
    const rect = layout.fieldRects.get(f.id);
    return rect ? { ...f, anchor: undefined, ...rect } : f;
  });
  return keepLinesOnEdges(
    placed,
    placed.map((f, i) => (f === fields[i] ? f : { ...f, ...savedBox(fields[i], f) })),
  );
}

/** Re-author a group's position so it self-places exactly where the layout
 * pass currently shows it: a stack's anchor coordinate maps back onto the
 * frame edge it tracks; a free group just syncs its (unused) origin. */
function reanchorAt(g: LayoutGroup, layout: LayoutResult): LayoutGroup {
  const rect = layout.groupRects.get(g.id);
  if (!rect) return g;
  if (isFreeGroup(g)) return { ...g, x: rect.x, y: rect.y };
  // The cross box becomes the frame too, so a stack that hugs across stays
  // put whatever its alignment (a fixed one's box already is its frame).
  return { ...g, ...holdStill(g, rect) };
}

const childGroupIds = (group: LayoutGroup): string[] =>
  group.children.map(parseGroupChildRef).filter((id): id is string => id !== null);

/** Dissolve a group. A top-level group dissolves losslessly: direct child
 * fields freeze at their computed rects, and nested child groups are
 * promoted re-anchored so they hold their computed position. A group inside
 * another hands its children to that group, in its place, as Figma does: a
 * stack around it then lays them out in its own direction, so they can
 * move, and Fill no longer names it. */
export function ungroup(
  group: LayoutGroup,
  fields: TemplateField[],
  groups: LayoutGroup[],
  layout: LayoutResult,
): UngroupResult {
  const promoted = childGroupIds(group);
  const ref = groupChildRef(group.id);
  return {
    fields: freezeChildFields(group, fields, layout),
    groups: groups
      .filter((g) => g.id !== group.id)
      .map((g) => {
        const at = g.children.indexOf(ref);
        if (at < 0) return promoted.includes(g.id) ? reanchorAt(g, layout) : g;
        const children = [
          ...g.children.slice(0, at),
          ...group.children,
          ...g.children.slice(at + 1),
        ];
        return withFillIn({ ...g, children });
      }),
  };
}

/** Convert a stack to a PLAIN group: the same freeze as ungroup — direct
 * child fields take their computed rects as authored values, nested stacks
 * re-anchor to hold still — but membership survives and the group becomes
 * mode "free". Always lossless. */
export function toFreeGroup(
  group: LayoutGroup,
  fields: TemplateField[],
  groups: LayoutGroup[],
  layout: LayoutResult,
): UngroupResult {
  const nested = childGroupIds(group);
  return {
    fields: freezeChildFields(group, fields, layout),
    groups: groups.map((g) => {
      if (g.id === group.id) {
        return reanchorAt(withPatch(g, { mode: "free", ...STACK_FRAME_CLEARED }), layout);
      }
      return nested.includes(g.id) ? reanchorAt(g, layout) : g;
    }),
  };
}

/** Convert a PLAIN group to a stack: direction, order, gap, anchor, and
 * alignment derive from where the children currently sit (the same
 * derivation as grouping a selection), so an arrangement that already
 * roughly forms a stack converts near-losslessly. The caller decides
 * whether to warn first, from an exact simulation via conversionShift. */
export function toStackGroup(
  group: LayoutGroup,
  fields: TemplateField[],
  groups: LayoutGroup[],
  layout: LayoutResult,
  kit: BrandKit | null,
  measure: LineMeasurer,
  /** Flow's choice, where the panel names one; otherwise inferred. */
  direction?: LayoutGroup["direction"],
): LayoutGroup {
  const members: Array<{ ref: string; ext: MemberExtents }> = [];
  for (const ref of group.children) {
    const nestedId = parseGroupChildRef(ref);
    if (nestedId !== null) {
      const nested = groups.find((g) => g.id === nestedId);
      if (!nested) continue;
      const r = layout.groupRects.get(nestedId) ?? {
        x: nested.x,
        y: nested.y,
        width: nested.crossSize,
        height: 0,
      };
      members.push({ ref, ext: { v: r, h: r } });
      continue;
    }
    const f = fields.find((x) => x.fieldKey === ref);
    if (!f) continue;
    members.push({ ref, ext: memberExtents(f, kit, measure) });
  }
  // A stack derived from where things sit has none of the frame's own
  // settings yet: those would move what the derivation just placed.
  if (members.length < 2) {
    return withPatch(group, {
      mode: "stack",
      ...STACK_FRAME_CLEARED,
      ...(direction && { direction }),
    });
  }
  const derived = deriveStackProps(members, direction);
  // Dangling refs (skipped above) stay members — other cleanup owns them.
  const kept = new Set(derived.children);
  derived.children = [...derived.children, ...group.children.filter((r) => !kept.has(r))];
  return withPatch(group, { mode: "stack", ...STACK_FRAME_CLEARED, ...derived });
}

/** A stack's Fill list keeps only refs it still has among its children. */
function withFillIn(g: LayoutGroup): LayoutGroup {
  if (!g.fill) return g;
  const fill = g.fill.filter((ref) => g.children.includes(ref));
  return fill.length === g.fill.length ? g : withPatch(g, { fill: fill.length ? fill : undefined });
}

/** Remove deleted fields from every group's children, along with refs to
 * groups the caller already removed; a group left with nothing dissolves.
 * A stack's Fill list follows its children. */
export function stripFieldsFromGroups(
  groups: LayoutGroup[] | undefined,
  deletedKeys: string[],
): LayoutGroup[] | undefined {
  if (!groups?.length) return groups;
  const deleted = new Set(deletedKeys);
  let gone: boolean;
  let next = groups.map((g) => ({
    ...g,
    children: g.children.filter((ref) => !deleted.has(ref)),
  }));
  // Dissolving an empty group can empty its parent — iterate to fixpoint.
  do {
    const ids = new Set(next.map((g) => g.id));
    const kept = next.map((g) => ({
      ...g,
      children: g.children.filter((ref) => {
        const id = parseGroupChildRef(ref);
        return id === null || ids.has(id);
      }),
    }));
    next = kept.filter((g) => g.children.length > 0);
    gone = next.length < kept.length;
  } while (gone);
  return next.length ? next.map(withFillIn) : undefined;
}

/** Follow a fieldKey rename through every group's children. */
export function renameKeyInGroups(
  groups: LayoutGroup[] | undefined,
  oldKey: string,
  newKey: string,
): LayoutGroup[] | undefined {
  if (!groups?.length || oldKey === newKey) return groups;
  const swap = (ref: string) => (ref === oldKey ? newKey : ref);
  return groups.map((g) =>
    g.children.includes(oldKey)
      ? { ...g, children: g.children.map(swap), ...(g.fill && { fill: g.fill.map(swap) }) }
      : g,
  );
}

/** Every field id inside the given groups (for delete-group semantics). */
export function fieldIdsInGroups(
  groupIds: string[],
  fields: TemplateField[],
  groups: LayoutGroup[],
): string[] {
  const keys = new Set<string>();
  for (const id of groupIds) {
    const g = groups.find((x) => x.id === id);
    if (g) for (const k of groupFieldKeys(g, groups)) keys.add(k);
  }
  return fields.filter((f) => keys.has(f.fieldKey)).map((f) => f.id);
}

/** Group ids inside the given groups, themselves included (delete cascade). */
/** What moving a whole group touches. The frames that travel with it, and
 * the fieldKeys inside it that carry their own coordinates — a plain group's
 * children self-place, so a delta writes through to each of them, while a
 * STACK re-places its children from its anchor, so only its frame is listed.
 *
 * One definition, two callers: a selection drag and an alignment both have to
 * answer this identically or the two would move a group differently. */
export function groupMoveTargets(
  groupIds: string[],
  groups: LayoutGroup[],
): { frameIds: Set<string>; fieldKeys: Set<string> } {
  const frameIds = new Set<string>();
  const fieldKeys = new Set<string>();
  const visit = (grp: LayoutGroup) => {
    if (frameIds.has(grp.id)) return;
    frameIds.add(grp.id);
    for (const ref of grp.children) {
      const nested = parseGroupChildRef(ref);
      if (nested !== null) {
        const child = groups.find((x) => x.id === nested);
        if (child) visit(child);
      } else if (isFreeGroup(grp)) {
        fieldKeys.add(ref);
      }
    }
  };
  for (const id of groupIds) {
    const g = groups.find((x) => x.id === id);
    if (!g) continue;
    if (isFreeGroup(g)) visit(g);
    else frameIds.add(g.id);
  }
  return { frameIds, fieldKeys };
}

export function groupIdsWithin(groupIds: string[], groups: LayoutGroup[]): string[] {
  const out = new Set<string>();
  const visit = (id: string) => {
    if (out.has(id)) return;
    out.add(id);
    const g = groups.find((x) => x.id === id);
    if (!g) return;
    for (const ref of g.children) {
      const nested = parseGroupChildRef(ref);
      if (nested) visit(nested);
    }
  };
  for (const id of groupIds) visit(id);
  return [...out];
}
