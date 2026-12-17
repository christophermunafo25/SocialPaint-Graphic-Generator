// Joined lines (CJ, 2026-12-16): one text field the member fills as
// several entries, painted as one line.
//
// A text field with two or more entries is a joined line. The member fills
// each entry on its own, and each value lives in FieldValues under the
// entry's key, never under the field's own fieldKey. The field paints the
// entries that hold text, in order, joined by its joiner (", " when
// absent), as one text with one fit. An empty entry drops out with its
// joiner, so a title with no organization never leaves "Title," behind.
// With nothing filled the field is empty, and its placeholder is the
// entries' placeholders joined the same way.
//
// No imports, so the edge functions can carry a byte-identical copy in
// supabase/functions/_shared/joinedLine.ts (joinedLine.test.ts compares
// the two). Change both or neither.

export const DEFAULT_JOINER = ", ";

/** An entry as these rules read it. Mirrors FieldEntry in src/lib/types.ts. */
export interface JoinedEntry {
  key: string;
  label: string;
  placeholder?: string;
  optional?: boolean;
}

/** The parts of a field these rules read. TemplateField satisfies it. */
export interface JoinableField {
  type: string;
  fieldKey: string;
  label: string;
  static?: boolean;
  optional?: boolean;
  placeholder?: string;
  entries?: JoinedEntry[];
  joiner?: string;
}

type Values = Readonly<Record<string, string | undefined>> | undefined;

/** A joined line's entries, or undefined for a field that takes one value. */
export function joinedEntries(field: JoinableField): JoinedEntry[] | undefined {
  if (field.static) return undefined;
  if (field.type !== "text" && field.type !== "multiline") return undefined;
  return field.entries && field.entries.length >= 2 ? field.entries : undefined;
}

export function joinerOf(field: JoinableField): string {
  return field.joiner ?? DEFAULT_JOINER;
}

/** What one entry paints: its value without the spaces around it. */
export function entryText(values: Values, key: string): string {
  return (values?.[key] ?? "").trim();
}

/** The member's value for a field: for a joined line, the entries that hold
 * text joined, or undefined when none do; for any other field, the value
 * under its fieldKey, exactly as before joined lines existed. */
export function memberValue(field: JoinableField, values: Values): string | undefined {
  const entries = joinedEntries(field);
  if (!entries) return values?.[field.fieldKey];
  const parts = entries.map((e) => entryText(values, e.key)).filter((t) => t !== "");
  return parts.length > 0 ? parts.join(joinerOf(field)) : undefined;
}

/** What a joined line paints with nothing filled: each entry's placeholder,
 * or its label, joined. Undefined for a field that takes one value. */
export function joinedPlaceholder(field: JoinableField): string | undefined {
  return joinedEntries(field)
    ?.map((e) => e.placeholder || e.label)
    .join(joinerOf(field));
}

/** Is a joined line one the member may leave entirely empty? Every entry
 * optional makes the line optional, as the field's own Optional does. */
export function everyEntryOptional(field: JoinableField): boolean {
  const entries = joinedEntries(field);
  return Boolean(entries && entries.every((e) => e.optional));
}

/** One value a member fills: an entry of a joined line, or the field. */
export interface ValueSlot {
  key: string;
  label: string;
  placeholder?: string;
  /** The member may leave it empty. */
  optional: boolean;
}

/** The values a member fills for a field, in form order. */
export function valueSlots(field: JoinableField): ValueSlot[] {
  const entries = joinedEntries(field);
  if (!entries) {
    return [
      {
        key: field.fieldKey,
        label: field.label,
        placeholder: field.placeholder,
        optional: Boolean(field.optional),
      },
    ];
  }
  return entries.map((e) => ({
    key: e.key,
    label: e.label,
    placeholder: e.placeholder,
    optional: Boolean(field.optional || e.optional),
  }));
}

/** The entries of a joined line the member still has to fill: not
 * optional, and holding no text. Empty for any other field. */
export function missingEntries(field: JoinableField, values: Values): JoinedEntry[] {
  const entries = joinedEntries(field);
  if (!entries || field.optional) return [];
  return entries.filter((e) => !e.optional && entryText(values, e.key) === "");
}

/** Has the member filled what a field asks for? A joined line asks for
 * every entry that is not optional; any other field for its value, read as
 * it always was. */
export function hasRequiredValues(field: JoinableField, values: Values): boolean {
  return joinedEntries(field)
    ? missingEntries(field, values).length === 0
    : Boolean(values?.[field.fieldKey]);
}

/** Values in which a field paints exactly `text`: under its key or, for a
 * joined line, as its first entry with the others empty. For measuring a
 * candidate line as a whole. */
export function withLineText(
  field: JoinableField,
  values: Readonly<Record<string, string>>,
  text: string,
): Record<string, string> {
  const entries = joinedEntries(field);
  if (!entries) return { ...values, [field.fieldKey]: text };
  const next: Record<string, string> = { ...values };
  entries.forEach((e, i) => {
    next[e.key] = i === 0 ? text : "";
  });
  return next;
}

/** The most characters an entry may hold so that the joined line stays
 * within `max`: what is left after the other entries that hold text and
 * the joiners this entry would add between them. */
export function entryRoom(field: JoinableField, values: Values, key: string, max: number): number {
  const entries = joinedEntries(field);
  if (!entries) return max;
  const others = entries
    .filter((e) => e.key !== key)
    .map((e) => entryText(values, e.key))
    .filter((t) => t !== "");
  const used = others.reduce((sum, t) => sum + t.length, 0);
  return Math.max(0, max - used - others.length * joinerOf(field).length);
}
