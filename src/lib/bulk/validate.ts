// The review pass over a mapped CSV: every row is checked against the
// template's own guardrails and then measured against real glyphs, and every
// problem is collected rather than the first one stopping the row.
//
// Overflow is a refusal here, not a warning. The product promise is that
// output is on-brand by construction, so a row whose text would run past
// its box is excluded from the export unless the person opts it in. The
// measurement goes through measureProposal, the same machinery Generate
// uses, so the review can never disagree with what the renderer paints.
//
// Pure: no React, no store, and the only DOM is behind the injected
// LineMeasurer, exactly as in measureProposal and the layout pass.

import type { BrandKit, FieldValues, TemplateField, TemplateSchema } from "../types";
import { isRequiredField } from "../templates/fieldRules";
import { joinedEntries, memberValue } from "../templates/joinedLine";
import type { LineMeasurer } from "../render/autoFit";
import { measureProposal } from "../generate/measureProposal";
import { fillableFields, rowToValues, rowVariantName, type ColumnMap } from "./mapping";
import { defaultVariant, hasVariants, variantByName } from "../templates/variants";

export type RowProblem =
  | { kind: "missing_required"; fieldKey: string; label: string }
  | {
      kind: "too_long";
      fieldKey: string;
      label: string;
      max: number;
      actual: number;
      /** A joined line: `label` names its entries, which share the limit. */
      together?: true;
    }
  | { kind: "not_an_option"; fieldKey: string; label: string; options: string[] }
  | { kind: "overflows"; fieldKey: string; label: string; characterBudget?: number };

export interface RowCheck {
  /** Zero-based index into the parsed data rows. */
  index: number;
  values: FieldValues;
  problems: RowProblem[];
  /** No problems at all. Only these rows export by default. */
  ok: boolean;
  /** The variation this row renders in. Set only when the template has
   * more than one look: the named one, else the default. */
  variantId?: string;
  /** Row-level notes that are NOT problems — the row still exports. Today:
   * a look name that matched nothing, so the default was used. */
  notes?: string[];
}

/** The fields as the template paints them: a joined line once, not its
 * entries, which is how a limit or a box is measured. */
function lineFields(schema: Pick<TemplateSchema, "fields">): TemplateField[] {
  const filled = new Set(fillableFields(schema).map((f) => f.fieldKey));
  return schema.fields.filter(
    (f) => filled.has(f.fieldKey) || joinedEntries(f)?.some((e) => filled.has(e.key)),
  );
}

/** What a person filling the spreadsheet calls a field: its label, or for
 * a joined line its entries' ("Title and Organization"), the columns they
 * fill. */
function columnsOf(field: TemplateField): string {
  const labels = joinedEntries(field)?.map((e) => e.label);
  if (!labels) return field.label;
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

type CheckableSchema = Pick<
  TemplateSchema,
  "fields" | "layoutGroups" | "canvasWidth" | "canvasHeight" | "variants"
>;

/** Check every row, in this order per row: required fields that are empty,
 * maxLength, select values outside the options, then measured overflow.
 * A select value that matches an option apart from case is rewritten to the
 * option's own spelling rather than reported: the spreadsheet says
 * "chicago", the template says "Chicago", and the graphic should say what
 * the admin designed. */
export function checkRows(
  schema: CheckableSchema,
  kit: BrandKit | null,
  rows: string[][],
  map: ColumnMap,
  measure: LineMeasurer,
): RowCheck[] {
  const fields = fillableFields(schema);
  const multiLook = hasVariants(schema);
  const fallback = defaultVariant(schema);
  return rows.map((row, index) => {
    const values = rowToValues(row, map);
    const problems: RowProblem[] = [];
    const notes: string[] = [];
    const valueOf = (key: string) => values[key] ?? "";

    // Which look. Matched by name, case-insensitively; an unknown name is a
    // note, not a refusal — the row renders in the default look and the
    // review table says so.
    let variantId: string | undefined;
    if (multiLook) {
      const wanted = rowVariantName(row, map);
      const match = wanted ? variantByName(schema, wanted) : undefined;
      variantId = (match ?? fallback)?.id;
      if (wanted && !match && fallback) {
        notes.push(
          `No variation called "${wanted}" on this template, so this row uses ${fallback.name}.`,
        );
      }
    }

    for (const f of fields) {
      if (isRequiredField(f) && valueOf(f.fieldKey).trim() === "") {
        problems.push({ kind: "missing_required", fieldKey: f.fieldKey, label: f.label });
      }
    }

    // A joined line's limit holds the entries together, joiners included,
    // so it is checked on the line as it paints, never entry by entry.
    for (const f of lineFields(schema)) {
      const actual = (memberValue(f, values) ?? "").length;
      if (f.maxLength && actual > f.maxLength) {
        problems.push({
          kind: "too_long",
          fieldKey: f.fieldKey,
          label: columnsOf(f),
          max: f.maxLength,
          actual,
          ...(joinedEntries(f) ? { together: true as const } : {}),
        });
      }
    }

    for (const f of fields) {
      if (f.type !== "select" || !f.options?.length) continue;
      const value = valueOf(f.fieldKey);
      if (value.trim() === "") continue;
      if (f.options.includes(value)) continue;
      const canonical = f.options.find(
        (o) => o.trim().toLowerCase() === value.trim().toLowerCase(),
      );
      if (canonical !== undefined) {
        values[f.fieldKey] = canonical;
        continue;
      }
      problems.push({
        kind: "not_an_option",
        fieldKey: f.fieldKey,
        label: f.label,
        options: f.options,
      });
    }

    // "shrinks" is not a problem: shrink-to-fit is the designed behavior.
    // Only a value the renderer cannot make fit at the floor is refused.
    // Measured as the bulk stage paints: an empty optional field is left off.
    const measured = measureProposal(schema, values, kit, measure, { emptyFields: "hideOptional" });
    for (const m of measured.fields) {
      if (m.fit !== "overflows") continue;
      const line = schema.fields.find((f) => f.fieldKey === m.fieldKey);
      problems.push({
        kind: "overflows",
        fieldKey: m.fieldKey,
        label: line ? columnsOf(line) : m.label,
        ...(m.characterBudget !== undefined ? { characterBudget: m.characterBudget } : {}),
      });
    }

    return {
      index,
      values,
      problems,
      ok: problems.length === 0,
      ...(variantId ? { variantId } : {}),
      ...(notes.length ? { notes } : {}),
    };
  });
}
