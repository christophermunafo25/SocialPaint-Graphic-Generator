// A joined line in a form: each entry stands in as a text field of its own.
//
// Every place a member fills a template (the fill page, public links, the
// phone's Quick edit, bulk fill, the chats) asks for values field by field,
// keyed by fieldKey. A joined line asks for one value per entry, keyed by
// the entry's key, so it takes part as its entries: one single-line text
// field each, labelled and keyed as the entry, required as the entry is.
// The forms, errors and checks then read entries exactly as they read
// fields. Only forms use these: the graphic is always painted from the
// template's own fields, where the line joins its entries
// (templates/joinedLine).

import type { FieldEntry, TemplateField } from "../types";
import { entryText, joinedEntries, memberValue } from "./joinedLine";

/** One entry of a joined line as a form field. It keeps the line's look,
 * so a surface that styles inputs after the field still can, and the
 * line's limit, which its entries share: no entry alone runs past it, and
 * a form checks them together (lineLimitErrors). */
export function entryAsField(line: TemplateField, entry: FieldEntry): TemplateField {
  return {
    ...line,
    id: `${line.id}-${entry.key}`,
    fieldKey: entry.key,
    label: entry.label,
    type: "text",
    placeholder: entry.placeholder,
    optional: line.optional || entry.optional || undefined,
    entries: undefined,
    joiner: undefined,
  };
}

/** A form's fields with every joined line in its place as its entries, in
 * entry order. Every other field comes back as it is. */
export function withEntryFields(fields: TemplateField[]): TemplateField[] {
  return fields.flatMap((f) => {
    const entries = joinedEntries(f);
    return entries ? entries.map((e) => entryAsField(f, e)) : [f];
  });
}

/** The joined line that holds the entry with this key, if any. */
export function lineOfEntry(fields: TemplateField[], key: string): TemplateField | undefined {
  return fields.find((f) => joinedEntries(f)?.some((e) => e.key === key));
}

/** Has the member filled a form's field? An entry counts once it holds
 * text: spaces alone paint nothing on its line, which would then show its
 * placeholders. Any other field reads as it always has. */
export function filledIn(
  fields: TemplateField[],
  values: Readonly<Record<string, string | undefined>>,
  field: TemplateField,
): boolean {
  return lineOfEntry(fields, field.fieldKey)
    ? entryText(values, field.fieldKey) !== ""
    : Boolean(values[field.fieldKey]);
}

/** The error for a joined line whose entries run past its limit. */
export function togetherTooLong(names: string, actual: number, max: number): string {
  return `${names} are ${actual} characters together and the limit is ${max}.`;
}

/** Every joined line whose entries come to more than its limit, joiners
 * included, as errors keyed by the entry that shows one: the last that
 * holds text, so a member typing on into the line meets it where they
 * type. Only joined lines: a field's own input already stops at its
 * limit. `limitOf` gives a line's limit, a bound type style's included. */
export function lineLimitErrors(
  fields: TemplateField[],
  values: Readonly<Record<string, string | undefined>>,
  limitOf: (f: TemplateField) => number | undefined,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const line of fields) {
    const entries = joinedEntries(line);
    const max = entries ? limitOf(line) : undefined;
    if (!entries || !max || max <= 0) continue;
    const actual = (memberValue(line, values) ?? "").length;
    if (actual <= max) continue;
    const last = [...entries].reverse().find((e) => entryText(values, e.key) !== "");
    if (last) errors[last.key] = togetherTooLong(lineName(line), actual, max);
  }
  return errors;
}

/** What to call a field where a person reads it: its label, or for a joined
 * line its entries' ("Title and Organization"), so the whole line never
 * reads as its first entry, which starts out with the line's own name. */
export function lineName(field: TemplateField): string {
  const labels = joinedEntries(field)?.map((e) => e.label.trim() || e.key);
  return labels ? joinNames(labels) : field.label;
}

/** Names as a sentence reads them: "Title", "Title and Organization",
 * "Session, Room and Time". */
export function joinNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
