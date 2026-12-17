// Joined lines from Figma (CJ, 2026-12-17). A row of text layers in a
// horizontal auto layout that reads as one line of copy, "Title" then ","
// then "Organization", lands as ONE text field with an entry per part
// (templates/joinedLine.ts). The member fills each part on its own and the
// line paints the parts that hold text, joined, so an empty part drops out
// with its comma, and the parts share one box, one limit and one fit.
//
// Read from the layers alone, after the walk and before the keys, so the
// plain import, auto-build and the offline replay agree. A row reads as a
// line only when joining its copy as text paints what Figma paints: every
// layer in it is one-line text in one look on one line, and every gap
// between two layers is what a space, or nothing, would leave. Anything
// else imports exactly as before. Pure: the tree and the walk's fields in,
// the fields and the walk's keys rewritten in place.

import { paints } from "./autoLayout.ts";
import { MAX_ENTRY_LABEL, MAX_JOINER, reslug } from "./autobuildValidate.ts";
import { slug, transformOf, type FigmaNode, type SuggestedField } from "./extract.ts";
import { growthAnchorOf, hugsWidth } from "./frameIntent.ts";
import { DEFAULT_JOINER, type JoinedEntry } from "./joinedLine.ts";
import { parseLayerName, roleLabel } from "./recipe.ts";

/** A line the import read, for the steps after it. */
export interface ImportedLine {
  fieldId: string;
  /** The row and every layer under it, all painted by the line: a pasted
   * row claims them from the decomposition. */
  nodeIds: string[];
  /** The first part, whose cap trim the line takes. */
  capNodeId: string;
}

const ROW_TYPES = new Set(["FRAME", "COMPONENT", "INSTANCE"]);
/** A gap this wide or narrower leaves no space between two layers. */
const TOUCHING_PX = 1;
/** A gap up to this share of the font size reads as one space. A wider one
 * sets the parts apart, which a line of text can't. */
const SPACE_SHARE = 0.6;
/** Layers on one line share their top and height within this. */
const SAME_LINE_PX = 0.5;
/** A part has a letter or a digit; a separator (a comma, a dot, a bar) has
 * neither. */
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const LINE_BREAK = /[\r\n\u{2028}\u{2029}]/u;

/** The names Figma gives a frame it made ("Frame 427"), which say nothing
 * about what the row holds. */
const DEFAULT_ROW_NAME = /^(?:Frame|Group|Component)(?: \d+)?$/;

/** Names as a sentence reads them: "Title and Organization", "Session, Room
 * and Time" (joinNames in src/lib/templates/entryFields.ts). */
const joinNames = (names: string[]): string =>
  names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const px = (v: number) => Math.round(v * 100) / 100;
const visible = (n: FigmaNode) => n.visible !== false;

/** Turned or mirrored: a mirror flips the sign of the transform's
 * determinant. */
const turned = (n: FigmaNode): boolean => {
  const m = n.relativeTransform;
  return (
    transformOf(n).rotation !== undefined || (!!m && m[0][0] * m[1][1] - m[0][1] * m[1][0] < 0)
  );
};

/** A frame a line reads through: horizontal auto layout that draws nothing
 * of its own, at full opacity, upright. */
const plainRow = (n: FigmaNode): boolean =>
  ROW_TYPES.has(n.type) &&
  n.layoutMode === "HORIZONTAL" &&
  n.primaryAxisAlignItems !== "SPACE_BETWEEN" &&
  !n.isMask &&
  !paints(n) &&
  (n.opacity ?? 1) >= 1 &&
  !turned(n);

const PACKED: Record<string, "left" | "center" | "right"> = {
  MIN: "left",
  CENTER: "center",
  MAX: "right",
};

/** Where the line's copy sits in its box: where the row packs its layers,
 * or, for a row as wide as its copy, the edge it grows from. */
function alignOf(row: FigmaNode, parent: FigmaNode | undefined): "left" | "center" | "right" {
  const packed = PACKED[row.primaryAxisAlignItems ?? "MIN"] ?? "left";
  return hugsWidth(row) ? (growthAnchorOf(row, parent) ?? packed) : packed;
}

interface Layer {
  node: FigmaNode;
  field: SuggestedField;
  copy: string;
  box: { x: number; y: number; width: number; height: number };
}

/** Everything about how a layer's copy paints: one line takes one look. */
const lookOf = (layer: Layer): string =>
  JSON.stringify([
    layer.field.fontFamily,
    layer.field.fontPostScriptName,
    layer.field.fontWeight,
    layer.field.fontStyle,
    layer.field.fontSizePx,
    layer.field.lineHeight,
    layer.field.letterSpacingPx,
    layer.field.uppercase,
    layer.node.style?.textCase ?? "ORIGINAL",
    layer.node.style?.textDecoration ?? "NONE",
    layer.field.colorHex,
    layer.field.opacity,
    layer.field.effects ?? null,
  ]);

/** A text layer a line can hold: the walk made it one plain text field on
 * one line, it is as wide as its copy, styled in one run, with no spaces at
 * either end, and its name sets no keys of its own. Keys on a layer say how
 * it behaves by itself, and that word stands: its row imports as layers. */
function lineLayer(node: FigmaNode, fields: SuggestedField[] | undefined): Layer | null {
  const field = fields?.length === 1 ? fields[0] : undefined;
  const box = node.absoluteBoundingBox;
  if (!field || !box) return null;
  if (field.type !== "text" || field.plateColor || field.textGradient) return null;
  if (field.rotation !== undefined || turned(node)) return null;
  if (node.style?.textAutoResize !== "WIDTH_AND_HEIGHT") return null;
  if ((node.characterStyleOverrides ?? []).some((v) => v !== 0)) return null;
  const copy = field.staticValue ?? "";
  if (!copy || copy !== copy.trim() || LINE_BREAK.test(copy)) return null;
  const parsed = parseLayerName(node.name);
  if (parsed && Object.keys(parsed.keys).length) return null;
  return { node, field, copy, box };
}

/** The text layers a row lays out, left to right, reading through the
 * plain rows inside it (a "Title group" holding a title and its comma), or
 * null when it holds anything else. Every layer read is added to
 * `nodeIds`. */
function layersOf(
  row: FigmaNode,
  bySource: Map<string, SuggestedField[]>,
  nodeIds: string[],
): Layer[] | null {
  const out: Layer[] = [];
  const read = (frame: FigmaNode): boolean => {
    for (const child of (frame.children ?? []).filter(visible)) {
      if (child.layoutPositioning === "ABSOLUTE") return false;
      nodeIds.push(child.id);
      if (child.type === "TEXT") {
        const layer = lineLayer(child, bySource.get(child.id));
        if (!layer) return false;
        out.push(layer);
      } else if (plainRow(child) && !bySource.has(child.id)) {
        if (!read(child)) return false;
      } else {
        return false;
      }
    }
    return true;
  };
  return read(row) ? out : null;
}

/** A row's parts and the one string that joins every two of them, or null
 * when the row isn't one line of copy a joiner rebuilds. A separator is
 * never first, last or doubled, and every join reads the same. */
function partsOf(layers: Layer[]): { parts: Layer[]; joiner: string } | null {
  if (layers.length < 2) return null;
  const first = layers[0];
  const look = lookOf(first);
  const fontSize = first.field.fontSizePx ?? 16;
  const parts: Layer[] = [];
  let joiner: string | undefined;
  let pending = "";
  let separated = false;
  for (const [i, layer] of layers.entries()) {
    if (lookOf(layer) !== look) return null;
    if (
      Math.abs(layer.box.y - first.box.y) > SAME_LINE_PX ||
      Math.abs(layer.box.height - first.box.height) > SAME_LINE_PX
    ) {
      return null;
    }
    const isPart = LETTER_OR_DIGIT.test(layer.copy);
    if (i === 0) {
      if (!isPart) return null;
      parts.push(layer);
      continue;
    }
    const prev = layers[i - 1];
    const gap = layer.box.x - (prev.box.x + prev.box.width);
    if (gap < -TOUCHING_PX || gap > SPACE_SHARE * fontSize) return null;
    const space = gap > TOUCHING_PX ? " " : "";
    if (isPart) {
      const join = (pending + space).replace(/\s+/g, " ");
      if (!join || (joiner !== undefined && join !== joiner)) return null;
      joiner = join;
      parts.push(layer);
      pending = "";
      separated = false;
    } else {
      if (separated) return null;
      separated = true;
      pending += space + layer.copy;
    }
  }
  if (separated || joiner === undefined || joiner.length > MAX_JOINER) return null;
  return { parts, joiner };
}

/** Entry names from the parts' layer names (a keyed name gives its role),
 * numbered in order where one repeats. */
function entryLabels(parts: Layer[]): string[] {
  const names = parts.map((p) => {
    const parsed = parseLayerName(p.node.name);
    const name = (parsed ? roleLabel(parsed.role) : p.node.name).trim();
    return (name || p.copy).slice(0, MAX_ENTRY_LABEL).trim();
  });
  return names.map((name, i) => {
    if (names.filter((n) => n === name).length < 2) return name;
    const nth = names.slice(0, i + 1).filter((n) => n === name).length;
    return `${name.slice(0, MAX_ENTRY_LABEL - 3).trim()} ${nth}`;
  });
}

/** Rewrite every row the walk's fields hold that reads as one line of copy
 * into a joined line, in place. The line takes its first part's place in
 * paint order, its parts' fields go, and their keys go back to `taken`
 * (the walk's own) before the line's are minted there. It lands Fixed,
 * painting the joined copy as designed, with the parts' copy as its
 * entries' samples. Template mode never reads the frame itself as a line;
 * a pasted row can be one. */
export function readJoinedLines(
  root: FigmaNode,
  fields: SuggestedField[],
  taken: Set<string>,
  mode: "template" | "elements" = "template",
): ImportedLine[] {
  const frame = root.absoluteBoundingBox;
  if (!frame) return [];
  const bySource = new Map<string, SuggestedField[]>();
  for (const f of fields) {
    bySource.set(f.sourceNodeId, [...(bySource.get(f.sourceNodeId) ?? []), f]);
  }
  const lines: ImportedLine[] = [];

  const lineAt = (row: FigmaNode, parent: FigmaNode | undefined): boolean => {
    const box = row.absoluteBoundingBox;
    if (!box || !plainRow(row) || bySource.has(row.id)) return false;
    const nodeIds = [row.id];
    const layers = layersOf(row, bySource, nodeIds);
    const read = layers ? partsOf(layers) : null;
    if (!layers || !read) return false;
    // The row's content box. A layer past it is clipped or spilling, and
    // isn't a line Figma paints whole.
    const left = box.x + (row.paddingLeft ?? 0);
    const right = box.x + box.width - (row.paddingRight ?? 0);
    if (
      layers.some(
        (l) => l.box.x < left - TOUCHING_PX || l.box.x + l.box.width > right + TOUCHING_PX,
      )
    ) {
      return false;
    }

    for (const l of layers) taken.delete(l.field.fieldKey);
    const labels = entryLabels(read.parts);
    // A row still under the name Figma gave it is named for its entries.
    const label = DEFAULT_ROW_NAME.test(row.name.trim()) ? joinNames(labels) : row.name;
    const fieldKey = slug(label, taken);
    const entries: JoinedEntry[] = read.parts.map((p, i) => ({
      key: reslug(labels[i], taken),
      label: labels[i],
      placeholder: p.copy.slice(0, 80),
    }));
    const copy = read.parts.map((p) => p.copy).join(read.joiner);
    const line: SuggestedField = {
      ...read.parts[0].field,
      id: crypto.randomUUID(),
      label,
      fieldKey,
      sourceNodeId: row.id,
      // Across the row's content box at the first part's line, which the
      // walk already grew back from any cap trim.
      x: px(left - frame.x),
      width: px(right - left),
      align: alignOf(row, parent),
      placeholder: copy.slice(0, 80),
      static: true,
      staticValue: copy,
      entries,
      ...(read.joiner === DEFAULT_JOINER ? {} : { joiner: read.joiner }),
    };

    const gone = new Set(layers.map((l) => l.field.id));
    const at = fields.findIndex((f) => gone.has(f.id));
    const kept = fields.filter((f) => !gone.has(f.id));
    kept.splice(at, 0, line);
    fields.splice(0, fields.length, ...kept);
    for (const l of layers) bySource.delete(l.node.id);
    bySource.set(row.id, [line]);
    lines.push({ fieldId: line.id, nodeIds, capNodeId: read.parts[0].node.id });
    return true;
  };

  const visit = (node: FigmaNode, parent: FigmaNode | undefined) => {
    if (!visible(node)) return;
    if ((mode === "elements" || node !== root) && lineAt(node, parent)) return;
    for (const child of node.children ?? []) visit(child, node);
  };
  visit(root, undefined);
  return lines;
}
