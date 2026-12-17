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
import { entryRoom, joinedEntries } from "./joinedLine";

/** One entry of a joined line as a form field. It keeps the line's look,
 * so a surface that styles inputs after the field still can, and the
 * line's limit as a loose fallback: a form that knows the line passes the
 * entry's share of it (entryRoom). */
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

/** The most a form's input takes: `limitOf` the field, or for an entry
 * what its joined line's limit leaves once the other entries are in. */
export function formMaxLength(
  fields: TemplateField[],
  values: Readonly<Record<string, string | undefined>>,
  field: TemplateField,
  limitOf: (f: TemplateField) => number | undefined,
): number | undefined {
  const line = lineOfEntry(fields, field.fieldKey);
  if (!line) return limitOf(field);
  const max = limitOf(line);
  return max === undefined ? undefined : entryRoom(line, values, field.fieldKey, max);
}

/** What to call a field where a person reads it: its label, or for a joined
 * line its entries' ("Title and Organization"), so the whole line never
 * reads as its first entry, which starts out with the line's own name. */
export function lineName(field: TemplateField): string {
  const labels = joinedEntries(field)?.map((e) => e.label.trim() || e.key);
  if (!labels) return field.label;
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}
