// How a public link's form lays its fields out (D48): one to a row, or two
// across where neighbours are the same kind of short answer.

import { lineOfEntry } from "../templates/entryFields";
import type { TemplateField } from "../types";

export type FieldSpan = "full" | "half";

/** One span per form field, in the form's order. Neighbouring short
 * answers (text and dropdowns) pair up, and so do neighbouring photos; an
 * odd one leads its neighbours at full width, as a name does over a job
 * title and a company. A paragraph always takes the full width. The
 * entries of a joined line pair with each other and nothing else, so what
 * reads as one line on the graphic sits on one row. */
export function fieldSpans(
  formFields: TemplateField[],
  memberFields: TemplateField[],
): FieldSpan[] {
  const spans = formFields.map((): FieldSpan => "full");
  const run = formFields.map((f) =>
    f.type === "multiline"
      ? null
      : `${f.type === "image" ? "photo" : "short"}:${lineOfEntry(memberFields, f.fieldKey)?.id ?? ""}`,
  );
  for (let start = 0; start < run.length;) {
    let end = start + 1;
    if (run[start] !== null) {
      while (end < run.length && run[end] === run[start]) end += 1;
      for (let i = start + ((end - start) % 2); i < end; i += 1) spans[i] = "half";
    }
    start = end;
  }
  return spans;
}
