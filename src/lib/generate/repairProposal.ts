// One repair round for one proposal: measure, send the overflowing fields
// back with their measured budgets, merge the rewrites, measure again. Never
// more than one round — if the rewrite still overflows, the caller drops the
// proposal rather than showing a member a graphic with text off the edge.
//
// Pure except for the injected repair function (the GenerateProvider in the
// app, a stub under vitest), mirroring how the layout pass injects its
// measurer.

import type { BrandKit, FieldValues, GenerateRepairField, TemplateSchema } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import type { LayoutOptions } from "../render/layout";
import {
  measureProposal,
  type FieldMeasurement,
  type ProposalMeasurement,
} from "./measureProposal";
import { joinedEntries, joinerOf } from "../templates/joinedLine";

/** The server round-trip, injected: template-generate's repair path via the
 * GenerateProvider. Returns a rewrite for each requested fieldKey. */
export type RepairFn = (templateId: string, fields: GenerateRepairField[]) => Promise<FieldValues>;

export interface RepairOutcome {
  /** The values to show — the originals when nothing overflowed, otherwise
   * the originals with the surviving rewrites merged in. */
  values: FieldValues;
  /** False means the proposal still overflows after its one repair round
   * (or the round itself failed) and must not be shown. */
  ok: boolean;
  /** Whether a repair round actually ran. */
  repaired: boolean;
  /** The final measurement, for anything the surface wants to report. */
  measurement: ProposalMeasurement;
}

type MeasurableSchema = Pick<
  TemplateSchema,
  "fields" | "layoutGroups" | "canvasWidth" | "canvasHeight"
>;

/** What to ask the model to rewrite for a field that overflows: the field,
 * or for a joined line its entries the member did not type, each with a
 * share of the line's budget in proportion to its length now, once the
 * joiners and the member's own entries are taken off. A zero budget means
 * the field alone cannot fix the overflow; 1 is the smallest the server
 * accepts, and the re-measure is what decides whether the round worked. */
function repairRequests(
  schema: MeasurableSchema,
  values: FieldValues,
  f: FieldMeasurement,
  protectedKeys: ReadonlySet<string> | undefined,
): GenerateRepairField[] {
  const budget = f.characterBudget ?? 0;
  const line = schema.fields.find((x) => x.fieldKey === f.fieldKey);
  const entries = line && joinedEntries(line);
  if (!line || !entries) {
    if (protectedKeys?.has(f.fieldKey)) return [];
    return [{ fieldKey: f.fieldKey, value: f.value, characterBudget: Math.max(1, budget) }];
  }
  const filled = entries
    .map((e) => ({ key: e.key, value: (values[e.key] ?? "").trim() }))
    .filter((e) => e.value);
  const free = filled.filter((e) => !protectedKeys?.has(e.key));
  const length = (list: typeof filled) => list.reduce((n, e) => n + e.value.length, 0);
  const room =
    budget - joinerOf(line).length * (filled.length - 1) - (length(filled) - length(free));
  return free.map((e) => ({
    fieldKey: e.key,
    value: e.value,
    characterBudget: Math.max(1, Math.floor((room * e.value.length) / Math.max(1, length(free)))),
  }));
}

export async function repairProposal(
  proposal: { templateId: string; values: FieldValues },
  schema: MeasurableSchema,
  kit: BrandKit | null,
  measure: LineMeasurer,
  repair: RepairFn,
  opts: {
    /** What the surface paints with (its empty-field mode and the look's
     * hidden keys), so the measurement matches the card. */
    layout?: LayoutOptions;
    /** Values the member typed (Template chat PROMPT §9.6): measured like
     * any other, never sent to be rewritten. */
    protectedKeys?: ReadonlySet<string>;
  } = {},
): Promise<RepairOutcome> {
  const first = measureProposal(schema, proposal.values, kit, measure, opts.layout);
  if (first.ok) {
    return { values: proposal.values, ok: true, repaired: false, measurement: first };
  }

  const requests: GenerateRepairField[] = first.fields
    .filter((f) => f.fit === "overflows")
    .flatMap((f) => repairRequests(schema, proposal.values, f, opts.protectedKeys));

  // Only the member's own values overflow: nothing to ask the model for.
  if (requests.length === 0) {
    return { values: proposal.values, ok: false, repaired: false, measurement: first };
  }

  let rewrites: FieldValues;
  try {
    rewrites = await repair(proposal.templateId, requests);
  } catch {
    // The round itself failed (server, network, validation). The proposal is
    // still overflowing, so it cannot be shown — same outcome as a rewrite
    // that did not fit.
    return { values: proposal.values, ok: false, repaired: true, measurement: first };
  }

  const merged: FieldValues = { ...proposal.values };
  for (const request of requests) {
    const rewrite = rewrites[request.fieldKey];
    if (typeof rewrite === "string" && rewrite.trim()) merged[request.fieldKey] = rewrite.trim();
  }

  const second = measureProposal(schema, merged, kit, measure, opts.layout);
  return { values: merged, ok: second.ok, repaired: true, measurement: second };
}
