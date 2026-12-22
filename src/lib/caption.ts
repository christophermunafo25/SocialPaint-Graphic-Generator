import type { FieldValues, TemplateField, TemplateSchema } from "./types";
import { entryText, everyEntryOptional, joinedEntries, memberValue } from "./templates/joinedLine";

/** What a caption tag reads, for a member field or a joined line's entry:
 * the value (a joined line's tag reads its filled entries, joined), and
 * whether the member may leave it empty. A key that names neither reads the
 * value stored under it, as before. */
function tagValue(
  fields: TemplateField[],
  values: FieldValues,
  key: string,
): { value: string | undefined; optional: boolean } {
  const field = fields.find((f) => f.fieldKey === key);
  if (field) {
    return {
      value: memberValue(field, values),
      optional: Boolean(field.optional) || everyEntryOptional(field),
    };
  }
  for (const f of fields) {
    const entry = joinedEntries(f)?.find((e) => e.key === key);
    if (entry) {
      return {
        value: entryText(values, key) || undefined,
        optional: Boolean(f.optional || entry.optional),
      };
    }
  }
  return { value: values[key], optional: false };
}

/**
 * Fill a caption template's {field_key} placeholders from entered values.
 * Unfilled placeholders render as a readable blank ("____") rather than
 * leaking the raw tag. An empty OPTIONAL field is left out of the caption,
 * as it is left off the graphic, and the doubled space it leaves is tidied.
 * A joined line's tag reads the whole line, and each of its entries has a
 * tag of its own (templates/joinedLine).
 */
export function mergeCaption(template: TemplateSchema, values: FieldValues): string {
  let blanked = false;
  const merged = template.captionTemplate.replace(/\{([a-zA-Z0-9_]+)\}/g, (raw, key: string) => {
    const field = template.fields.find((f) => f.fieldKey === key);
    // Static elements have fixed content, not member values.
    if (field?.static) return field.type === "image" ? raw : field.staticValue || "____";
    const { value, optional } = tagValue(template.fields, values, key);
    if (!value && optional) {
      blanked = true;
      return "";
    }
    if (!value) return "____";
    if (field?.type === "image") return raw; // images have no caption text
    return value;
  });
  if (!blanked) return merged;
  return merged
    .split("\n")
    .map((line) => line.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/, ""))
    .join("\n");
}

/** One run of a merged caption: the template's own words, or words that
 * came from a field (`fromField`). */
export interface CaptionRun {
  text: string;
  fromField: boolean;
}

/**
 * The merged caption as runs, so the fill page can set the words that came
 * from the fields apart from the template's own (Caption box, J63). The
 * runs join to exactly `mergeCaption(template, values)`; where tidying an
 * empty optional field's space would break that, the whole caption comes
 * back as one run of the template's words.
 */
export function captionRuns(template: TemplateSchema, values: FieldValues): CaptionRun[] {
  const merged = mergeCaption(template, values);
  const runs: CaptionRun[] = [];
  const source = template.captionTemplate;
  const tag = /\{([a-zA-Z0-9_]+)\}/g;
  let last = 0;
  for (let m = tag.exec(source); m; m = tag.exec(source)) {
    if (m.index > last) runs.push({ text: source.slice(last, m.index), fromField: false });
    const key = m[1];
    const field = template.fields.find((f) => f.fieldKey === key);
    const { value } = tagValue(template.fields, values, key);
    const filled =
      !field?.static && field?.type !== "image" && typeof value === "string" && value !== "";
    const one: TemplateSchema = { ...template, captionTemplate: m[0] };
    runs.push({ text: mergeCaption(one, values), fromField: filled });
    last = m.index + m[0].length;
  }
  if (last < source.length) runs.push({ text: source.slice(last), fromField: false });
  const kept = runs.filter((r) => r.text !== "");
  return kept.map((r) => r.text).join("") === merged ? kept : [{ text: merged, fromField: false }];
}

/** Rewrite every {oldKey} tag to {newKey} — keeps a caption template in sync
 * when renaming a field re-derives its merge tag. */
export function retagCaption(caption: string, oldKey: string, newKey: string): string {
  if (!caption || oldKey === newKey) return caption;
  return caption.split(`{${oldKey}}`).join(`{${newKey}}`);
}

/** Whether a field or one of a joined line's entries already holds `key`:
 * the check before keeping a key that came from elsewhere (an import). */
export function keyTaken(fields: readonly TemplateField[], key: string): boolean {
  return fields.some((f) => f.fieldKey === key || f.entries?.some((e) => e.key === key));
}

/** Suggest a unique snake_case field key from a label ("Team Name" → team_name).
 * A joined line's entry keys share the namespace (they are merge tags and
 * value keys too), so a key is taken when any field or entry holds it, or
 * when it is in `alsoTaken`. */
export function suggestFieldKey(
  label: string,
  taken: TemplateField[],
  alsoTaken: readonly string[] = [],
): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "field";
  const used = new Set(alsoTaken);
  for (const f of taken) {
    used.add(f.fieldKey);
    for (const e of f.entries ?? []) used.add(e.key);
  }
  let key = base;
  let n = 2;
  while (used.has(key)) key = `${base}_${n++}`;
  return key;
}
