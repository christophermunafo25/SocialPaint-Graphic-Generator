import type { FieldEntry, TemplateField } from "../types";
import { keyTaken, suggestFieldKey } from "../caption";

/** A field key the form and the caption can use as it stands. */
export const FIELD_KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;

/** A joined line's entries as the line lands beside `taken`: each keeps
 * its key while the form can use it and nothing there, the line's own key
 * or an earlier entry holds it, and takes a fresh one from its name
 * otherwise. An entry key is a merge tag and a value key, so it shares the
 * namespace with every field key. Undefined for a field without entries. */
export function landedEntries(
  line: Pick<TemplateField, "fieldKey" | "entries">,
  taken: TemplateField[],
): FieldEntry[] | undefined {
  if (!line.entries) return undefined;
  const own = [line.fieldKey];
  return line.entries.map((e) => {
    const keep = FIELD_KEY_RE.test(e.key) && !own.includes(e.key) && !keyTaken(taken, e.key);
    const key = keep ? e.key : suggestFieldKey(e.label, taken, own);
    own.push(key);
    return keep ? e : { ...e, key };
  });
}

/** A caption written against an import's keys, its tags re-pointed at the
 * keys the landing gave each field and each joined line's entries (matched
 * by field id and entry position). One pass, so a tag is never moved twice
 * when one key moved to where another came from. */
export function landedCaption(
  caption: string,
  arrived: readonly TemplateField[],
  landed: readonly TemplateField[],
): string {
  const landedById = new Map(landed.map((f) => [f.id, f]));
  const moved = new Map<string, string>();
  for (const f of arrived) {
    const to = landedById.get(f.id);
    if (!to) continue;
    if (to.fieldKey !== f.fieldKey) moved.set(f.fieldKey, to.fieldKey);
    f.entries?.forEach((e, i) => {
      const key = to.entries?.[i]?.key;
      if (key && key !== e.key) moved.set(e.key, key);
    });
  }
  if (!moved.size || !caption) return caption;
  return caption.replace(/\{([^{}]+)\}/g, (tag, key: string) => {
    const to = moved.get(key);
    return to === undefined ? tag : `{${to}}`;
  });
}

/** The imported fields as they land in a draft: each keyed against the
 * fields already there (a joined line's entries too) and stacked above them
 * in arrival order (walk order, which is paint order). The result stays in paint order, which the
 * background recompose relies on to put each overlay layer back above the
 * right field. Shared by the builder's import and the fidelity harness's
 * offline replay, so both land an import the same way. */
export function stackImported(
  incoming: TemplateField[],
  existing: TemplateField[],
  keyFor: (field: TemplateField, existing: TemplateField[]) => string,
): TemplateField[] {
  const taken = [...existing];
  let z = taken.reduce((m, f) => Math.max(m, f.zIndex ?? 0), 0);
  return incoming.map((f) => {
    const fieldKey = keyFor(f, taken);
    const next: TemplateField = {
      ...f,
      fieldKey,
      ...(f.entries ? { entries: landedEntries({ ...f, fieldKey }, taken) } : {}),
      zIndex: ++z,
    };
    taken.push(next);
    return next;
  });
}

/** The same fields in the order the form reads them: the member fields
 * `formOrder` names first, in its order, then everything else as it came.
 * Only the array moves. Each field keeps the zIndex it paints at, so
 * nothing moves on the canvas. */
export function inFormOrder(fields: TemplateField[], formOrder?: string[]): TemplateField[] {
  if (!formOrder?.length) return fields;
  const rank = new Map(formOrder.map((id, i) => [id, i]));
  const named = fields
    .filter((f) => rank.has(f.id))
    .sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  return [...named, ...fields.filter((f) => !rank.has(f.id))];
}

/** Fields keyed and stacked against an older copy of the draft, made safe
 * to append to `existing`: a key or a joined line's entry key that now
 * clashes is suggested afresh, and the group moves up together so it still
 * paints above everything there. Pure, so it can run inside a state
 * updater. */
export function landOnTop(incoming: TemplateField[], existing: TemplateField[]): TemplateField[] {
  if (!incoming.length) return incoming;
  const top = existing.reduce((m, f) => Math.max(m, f.zIndex ?? 0), 0);
  const lowest = incoming.reduce((m, f) => Math.min(m, f.zIndex ?? 0), Infinity);
  const lift = Math.max(0, top + 1 - lowest);
  const taken = [...existing];
  return incoming.map((f) => {
    const clash = keyTaken(taken, f.fieldKey);
    const fieldKey = clash ? suggestFieldKey(f.label, taken) : f.fieldKey;
    const next: TemplateField = {
      ...f,
      fieldKey,
      ...(f.entries ? { entries: landedEntries({ ...f, fieldKey }, taken) } : {}),
      zIndex: (f.zIndex ?? 0) + lift,
    };
    taken.push(next);
    return next;
  });
}
