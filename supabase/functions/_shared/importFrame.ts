// The network-free half of a Figma template import, extracted PURE from
// figma-import/index.ts so the fidelity harness can replay an import offline
// against a saved node tree (brand-system Phase 4). The edge function fetches
// and re-hosts; everything that decides what the import becomes lives here.

import {
  aroundChildren,
  effectsOf,
  walk,
  type FigmaNode,
  type ImportedEffect,
  type ImportWarning,
  type SuggestedField,
} from "./extract.ts";
import { decomposeFrame, decomposeUnclaimed, type LayerNode } from "./figmaLayers.ts";
import { applyFrameIntent, type CapTrim, type FieldIntent, type TextBoxes } from "./frameIntent.ts";
import { proposeStacks, type ImportedLayoutGroup } from "./autoLayout.ts";
import { logError } from "./http.ts";
import { readJoinedLines, type ImportedLine } from "./joinedLineImport.ts";
import type { ParseReport } from "./recipe.ts";

/** The parse report of a frame whose keys couldn't be read. */
const UNREAD: ParseReport = {
  layers: 0,
  keyed: 0,
  kinds: {},
  unknownKinds: [],
  unknownKeys: [],
  invalid: [],
};

export interface FrameImport {
  fields: SuggestedField[];
  /** Template mode: the frame's own effects (its grain, an inner glow),
   * which land on the canvas. */
  canvasEffects?: ImportedEffect[];
  warnings: ImportWarning[];
  /** What the layer names declare, per field that came from a keyed layer
   * (import intent, Phase 1). Already applied to `fields`. */
  intents: FieldIntent[];
  /** How much of the frame is keyed, and what the grammar didn't know. */
  parse: ParseReport;
  /** Text boxes grown back from a cap trim, for the browser to re-place
   * from real font metrics. */
  capTrim: CapTrim[];
  /** The box each text landed apart from, which it reads from in the form. */
  boxes: TextBoxes;
  /** The stacks the frame's auto layout proposes (auto layout, Phase 2),
   * for the browser to settle and keep or drop. */
  groups: ImportedLayoutGroup[];
  /** Rows of text read as joined lines, one field each, with the layers
   * each paints. */
  lines: ImportedLine[];
  /** Elements mode: what no element paints, in paint order. Worked out here
   * because landing the artwork strips which fill a photo's element is. */
  leftover?: ReturnType<typeof decomposeFrame>;
}

/** Fields from the tree, coordinates relative to the node's own box.
 * Template mode walks the frame's CHILDREN (the frame itself is the
 * background); elements mode walks the node itself, so a single pasted text
 * layer is its own element. A frame or a pasted layer that is itself turned
 * lands as it looks on the page, and what it holds turns with it. */
export function importFrame(
  root: FigmaNode,
  mode: "template" | "elements" = "template",
): FrameImport {
  const frame = root.absoluteBoundingBox!;
  const fields: SuggestedField[] = [];
  const warnings: ImportWarning[] = [];
  const taken = new Set<string>();
  const seenIds = new Set<string>();
  try {
    if (mode === "elements") {
      walk(root, frame, fields, warnings, taken, seenIds);
    } else {
      const inside = aroundChildren(root);
      for (const child of root.children ?? []) {
        walk(child, frame, fields, warnings, taken, seenIds, inside);
      }
    }
  } catch (e) {
    logError("importFrame", e);
    warnings.push({
      layer: root.name,
      nodeId: root.id,
      issue: "field detection stopped early, so map the fields by hand.",
      severity: "degraded",
    });
  }
  // Rows of text that read as one line of copy, read before the keys so a
  // key on the row applies to its line. A read that can't finish leaves the
  // fields as the walk made them.
  let lines: ImportedLine[] = [];
  // The read replaces fields in the array and never changes one, so the
  // array alone is what a failed read has to put back.
  const walked = [...fields];
  const walkedKeys = [...taken];
  try {
    lines = readJoinedLines(root, fields, taken, mode);
  } catch (e) {
    logError("importFrame", e);
    fields.splice(0, fields.length, ...walked);
    taken.clear();
    for (const key of walkedKeys) taken.add(key);
  }
  // The keys in the layer names, applied to the fields they describe. Keys
  // that can't be read leave the frame importing as if it had none: the
  // fields go back to what the walk and the line read made.
  let intents: FieldIntent[] = [];
  let parse: ParseReport = { ...UNREAD };
  let capTrim: CapTrim[] = [];
  let boxes: TextBoxes = new Map();
  const unkeyed = structuredClone(fields);
  const said = warnings.length;
  const capNodes = new Map(lines.map((l) => [l.fieldId, l.capNodeId]));
  try {
    ({ intents, parse, capTrim, boxes } = applyFrameIntent(root, fields, warnings, capNodes));
  } catch (e) {
    logError("importFrame", e);
    fields.splice(0, fields.length, ...unkeyed);
    warnings.length = said;
    warnings.push({
      layer: root.name,
      nodeId: root.id,
      issue: "the keys in this frame's layer names couldn't be read, so it imported without them.",
      severity: "degraded",
    });
  }
  // Auto layout read as stacks, from the fields as the keys left them.
  let groups: ImportedLayoutGroup[] = [];
  try {
    const proposed = proposeStacks(root, fields, mode);
    groups = proposed.groups;
    warnings.push(...proposed.warnings);
  } catch (e) {
    // The fields stand without stacks, exactly as before.
    logError("importFrame", e);
  }
  if (mode === "template" && !fields.length) {
    warnings.push({
      layer: root.name,
      nodeId: root.id,
      issue:
        "no text, image or shape layers were found, so draw fields on the imported background.",
      severity: "info",
    });
  }
  // The canvas draws grain and inner shadows; a frame's drop shadow or blur
  // has nothing around it to paint on, so it is left out, and said once.
  const warn = (issue: string, severity: "info" | "degraded" = "degraded") =>
    warnings.push({ layer: root.name, nodeId: root.id, issue, severity });
  const rootEffects = mode === "template" ? effectsOf(root, warn) : undefined;
  const canvasEffects = rootEffects?.filter((e) => e.type === "noise" || e.type === "innerShadow");
  if (rootEffects && canvasEffects && canvasEffects.length < rootEffects.length) {
    warn(
      "the frame's own shadow or blur can't be drawn on the canvas, so it was left out.",
      "info",
    );
  }
  return {
    fields,
    canvasEffects: canvasEffects?.length ? canvasEffects : undefined,
    warnings,
    intents,
    parse,
    capTrim,
    boxes,
    groups,
    lines,
    ...(mode === "elements" ? { leftover: leftoverOf(root as LayerNode, fields, lines) } : {}),
  };
}

/** What a pasted layer's elements don't paint. */
function leftoverOf(
  root: LayerNode,
  fields: SuggestedField[],
  lines: ImportedLine[],
): ReturnType<typeof decomposeFrame> {
  const claimed = claimedIdsOf(fields, lines);
  if (!claimed.length) return decomposeUnclaimed(root);
  const own = fields.find((f) => f.sourceNodeId === root.id);
  return decomposeFrame(root, claimed, own?.fillImageRef);
}

/** Image-fill refs the import needs resolved (/v1/files/{key}/images). */
export const fillRefsOf = (fields: SuggestedField[]): string[] =>
  fields.flatMap((f) => (f.type === "image" && f.fillImageRef ? [f.fillImageRef] : []));

/** Node ids the import needs rendered: plain image fields, plus the fallback
 * for fills that couldn't be resolved (children bake in there, but the
 * element staying visible beats an empty hole). */
export const renderIdsOf = (
  fields: SuggestedField[],
  fills: Record<string, string | null | undefined>,
): string[] =>
  fields
    .filter((f) => f.type === "image" && (!f.fillImageRef || !fills[f.fillImageRef]))
    .map((f) => f.sourceNodeId);

/** Every layer a pasted layer's fields paint themselves, which its
 * decomposition into pieces leaves out: each field's own layer, and every
 * layer under a joined line's row. */
export const claimedIdsOf = (fields: SuggestedField[], lines: ImportedLine[]): string[] => [
  ...fields.map((f) => f.sourceNodeId),
  ...lines.flatMap((l) => l.nodeIds),
];

/** Mask nodes the import needs rendered alone. */
export const maskIdsOf = (fields: SuggestedField[]): string[] =>
  fields.flatMap((f) => (f.maskNodeId ? [f.maskNodeId] : []));

export interface ImportSources {
  fills: Record<string, string | null | undefined>;
  renders: Record<string, string | null | undefined>;
  masks: Record<string, string | null | undefined>;
}

/** Give every fixed image field its designed artwork, and every masked field
 * its mask, from resolved sources. `host` re-homes a source URL (storage in
 * the edge function, the identity offline) and answers null on failure. A
 * field whose children were lifted separately gets the bare image FILL (a
 * node render would bake the lifted children into the pixels twice);
 * everything else keeps the exact node render. Strips the import-internal
 * keys. */
export async function landImageAssets(
  fields: SuggestedField[],
  sources: ImportSources,
  host: (url: string, kind: "element" | "mask") => Promise<string | null>,
  warnings: ImportWarning[],
): Promise<void> {
  for (const f of fields.filter((f) => f.type === "image")) {
    let renderUrl: string | null | undefined;
    if (f.fillImageRef) {
      renderUrl = sources.fills[f.fillImageRef];
      if (!renderUrl) {
        renderUrl = sources.renders[f.sourceNodeId];
        warnings.push({
          layer: f.label,
          nodeId: f.sourceNodeId,
          issue:
            "the image fill couldn't be resolved, so the elements inside it are baked into the image.",
          severity: "degraded",
        });
      }
      delete f.fillImageRef;
    } else {
      renderUrl = sources.renders[f.sourceNodeId];
    }
    const hosted = renderUrl ? await host(renderUrl, "element") : null;
    if (hosted) f.staticValue = hosted;
    else {
      // Nothing to show fixed: land it as an (empty) member field so the
      // admin sees the gap instead of an invisible element.
      f.static = undefined;
      warnings.push({
        layer: f.label,
        nodeId: f.sourceNodeId,
        issue: "the image couldn't be rendered, so it landed as an empty field.",
        severity: "degraded",
      });
    }
  }
  // Custom-shape masks: each mask node rendered ALONE; the field clips
  // whatever image it holds, member replacements included, to that render's
  // alpha channel.
  for (const f of fields.filter((f) => f.maskNodeId)) {
    const renderUrl = sources.masks[f.maskNodeId!];
    const hosted = renderUrl ? await host(renderUrl, "mask") : null;
    if (hosted) f.maskUrl = hosted;
    else {
      warnings.push({
        layer: f.label,
        nodeId: f.sourceNodeId,
        issue: "the mask couldn't be rendered, so the image imports as a plain rectangle.",
        severity: "degraded",
      });
    }
    delete f.maskNodeId;
  }
}
