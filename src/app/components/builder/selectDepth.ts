/* Figma's selection depth on the canvas (docs/design/auto-layout/PANEL.md).
 *
 * A click selects the outermost group around what it lands on, unless you
 * are already working inside one of those groups: then it selects the
 * element one level inside the deepest of them, so siblings of the
 * selection stay a click away and a click outside goes back to the top.
 * A double-click (or Enter) goes one level in, Shift+Enter one level out,
 * and Cmd-click or Alt-click selects at any depth.
 *
 * Ids are selection ids, as the builder's selection holds them: a field's
 * id, or `group:<id>` for a group. */

import type { LayoutGroup, TemplateField } from "@/lib/types";
import { groupChildRef, parseGroupChildRef } from "@/lib/types";
import type { Rect } from "@/lib/render/layout";

type Fields = ReadonlyArray<Pick<TemplateField, "id" | "fieldKey">>;
type Groups = ReadonlyArray<LayoutGroup>;

/** The group directly around a selection id, as a selection id. */
export function parentOf(id: string, fields: Fields, groups: Groups): string | null {
  const ref = parseGroupChildRef(id) !== null ? id : fields.find((f) => f.id === id)?.fieldKey;
  if (ref === undefined) return null;
  const parent = groups.find((g) => g.children.includes(ref));
  return parent ? groupChildRef(parent.id) : null;
}

/** The groups around `id`, outermost first, then `id` itself. */
export function chainOf(id: string, fields: Fields, groups: Groups): string[] {
  const chain = [id];
  const seen = new Set(chain);
  for (let p = parentOf(id, fields, groups); p && !seen.has(p); p = parentOf(p, fields, groups)) {
    chain.unshift(p);
    seen.add(p);
  }
  return chain;
}

/** What a plain click on `hit` (the element or group frame under the
 * pointer) selects, given the selection it lands on. The deepest group
 * around the last selected element that also holds `hit` is where you are
 * working: the click selects the element one level inside it. Outside every
 * such group, it selects the outermost group. A click on a group's own
 * frame, between its children, selects that group. */
export function clickTarget(
  hit: string,
  selection: readonly string[],
  fields: Fields,
  groups: Groups,
): string {
  const chain = chainOf(hit, fields, groups);
  const last = selection[selection.length - 1];
  const seen = new Set<string>();
  for (
    let at = last === undefined ? null : parentOf(last, fields, groups);
    at && !seen.has(at);
    at = parentOf(at, fields, groups)
  ) {
    seen.add(at);
    const i = chain.indexOf(at);
    if (i >= 0) return chain[Math.min(i + 1, chain.length - 1)];
  }
  return chain[0];
}

/** One level in from `target` toward `hit`: what a double-click selects.
 * Undefined when `hit` is `target` itself or not inside it. */
export function stepIn(
  target: string,
  hit: string,
  fields: Fields,
  groups: Groups,
): string | undefined {
  const chain = chainOf(hit, fields, groups);
  const i = chain.indexOf(target);
  return i >= 0 && i < chain.length - 1 ? chain[i + 1] : undefined;
}

/** Enter: the children of every selected group, in their order. Undefined
 * when no group is selected, so a field's Enter can do what its
 * double-click does. */
export function childrenOf(
  selection: readonly string[],
  fields: Fields,
  groups: Groups,
): string[] | undefined {
  const out: string[] = [];
  let any = false;
  for (const id of selection) {
    const gid = parseGroupChildRef(id);
    const g = gid === null ? undefined : groups.find((x) => x.id === gid);
    if (!g) continue;
    any = true;
    for (const ref of g.children) {
      const nested = parseGroupChildRef(ref);
      const child =
        nested !== null
          ? groups.some((x) => x.id === nested)
            ? ref
            : undefined
          : fields.find((f) => f.fieldKey === ref)?.id;
      if (child && !out.includes(child)) out.push(child);
    }
  }
  return any ? out : undefined;
}

/** Shift+Enter: the group around each selected element. One at the top
 * level stays selected. */
export function parentsOf(selection: readonly string[], fields: Fields, groups: Groups): string[] {
  const out: string[] = [];
  for (const id of selection) {
    const p = parentOf(id, fields, groups) ?? id;
    if (!out.includes(p)) out.push(p);
  }
  return out;
}

/** Whether `id` is held, or held inside, anything in `selection`: a right
 * click there keeps the selection it lands on. */
export function withinSelection(
  id: string,
  selection: readonly string[],
  fields: Fields,
  groups: Groups,
): boolean {
  return chainOf(id, fields, groups).some((c) => selection.includes(c));
}

/** Where a dragged stack member lands among the others (in stack order,
 * without it), from where its centre is now. Along the stack it goes
 * before the first member whose centre it has not passed. A wrapping stack
 * first picks the line nearest the centre across, then does the same along
 * that line. */
export function reorderIndex(
  others: readonly Rect[],
  center: { x: number; y: number },
  vertical: boolean,
  wrap: boolean,
): number {
  const main = (r: Rect) => (vertical ? r.y : r.x);
  const mainMid = (r: Rect) => (vertical ? r.y + r.height / 2 : r.x + r.width / 2);
  const at = vertical ? center.y : center.x;
  const before = (from: number, to: number): number => {
    for (let i = from; i < to; i++) if (at < mainMid(others[i])) return i;
    return to;
  };
  if (!wrap || others.length === 0) return before(0, others.length);

  // Lines, in order: a member that starts behind the one before it has
  // wrapped onto the next line.
  const cross = (r: Rect) => (vertical ? r.x : r.y);
  const crossLen = (r: Rect) => (vertical ? r.width : r.height);
  const lines: Array<{ from: number; to: number; start: number; end: number }> = [];
  others.forEach((r, i) => {
    const line = lines[lines.length - 1];
    if (!line || main(r) < main(others[i - 1])) {
      lines.push({ from: i, to: i + 1, start: cross(r), end: cross(r) + crossLen(r) });
    } else {
      line.to = i + 1;
      line.start = Math.min(line.start, cross(r));
      line.end = Math.max(line.end, cross(r) + crossLen(r));
    }
  });
  const across = vertical ? center.x : center.y;
  const distance = (l: { start: number; end: number }) =>
    across < l.start ? l.start - across : across > l.end ? across - l.end : 0;
  const line = lines.reduce((best, l) => (distance(l) < distance(best) ? l : best));
  return before(line.from, line.to);
}
