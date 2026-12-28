// An imported auto layout's own settings, fitted to where its elements paint.
//
// Figma's numbers describe the boxes Figma drew. Text is where ours differ:
// a layer trimmed to its cap height paints in whole lines here, so it runs
// past Figma's box above and below, and the gaps around it have that much
// less to cover. Laid out with Figma's numbers, everything after its first
// line would move. This module keeps what each setting says (which sides
// hug, whether it wraps, fills or clips, the edge that holds, the alignment)
// and reads the numbers from the painted boxes, against the frame Figma drew.
//
// A frame that hugs keeps its padding, and its edges follow what it holds. A
// fixed frame keeps its edges: the padding makes up the difference, and only
// where there isn't enough of it does an edge move out, so what a clipping
// frame cut off in Figma is all it cuts here.
//
// Pure: stacks and painted boxes in, stacks out. Whether anything moved is
// the caller's to check (./importGroups.ts).

import type { GroupAxisPoint, LayoutGroup } from "../types";
import { parseGroupChildRef } from "../types";
import { axisOffset, axisPadOf, type Rect } from "../render/layout";
import { holdStill, paddingPatch, syncFills, withPatch } from "../templates/stackSizing";

/** A stack to fit: its settings as Figma has them, and the frame it drew,
 * with the thickness of its lines where it wraps. */
export interface FrameToFit {
  group: LayoutGroup;
  frame: Rect & { line?: number };
}

/** A stretch of one axis. */
interface Span {
  lo: number;
  hi: number;
}

/** A frame along one axis: its edges, and the padding inside them. */
interface Fit extends Span {
  padLo: number;
  padHi: number;
}

/** A number this close to Figma's is Figma's. */
const NEAR_PX = 0.5;

/** How much further along both its edges sit when a child follows another
 * on the same line, at the least. */
const SAME_LINE_PX = 2;

const px = (v: number) => Math.round(v * 100) / 100;
const lengthOf = (s: Span) => s.hi - s.lo;
const innerOf = (f: Fit): Span => ({ lo: f.lo + f.padLo, hi: f.hi - f.padHi });
const spanOf = (r: Rect, axis: "x" | "y"): Span =>
  axis === "x" ? { lo: r.x, hi: r.x + r.width } : { lo: r.y, hi: r.y + r.height };

/** Where a stretch is held. */
const pointOf = (s: Span, point: GroupAxisPoint) => s.lo + axisOffset(point, lengthOf(s), 0);

/** A stretch `length` long, held at the same point as `at`. */
function heldAt(point: GroupAxisPoint, at: Span, length: number): Span {
  const lo = at.lo + axisOffset(point, lengthOf(at), length);
  return { lo, hi: lo + length };
}

/** The space that keeps a run of neighbours where they are: Figma's number
 * where it does, a whole one where that does, or the mean to the hundredth.
 * `run` is how many of them add up along the longest line. */
function spacing(spaces: number[], figma: number, run: number): number {
  if (!spaces.length) return figma;
  const mean = spaces.reduce((sum, s) => sum + s, 0) / spaces.length;
  const holds = (v: number) => Math.abs(v - mean) * run <= NEAR_PX;
  return [figma, Math.round(mean)].find(holds) ?? px(mean);
}

/** The runs a wrapping stack's children are on, by where they sit: a child
 * that isn't further along at both edges than the one before it starts a
 * new line. */
function linesOf(spans: Span[], wraps: boolean): number[][] {
  const lines: number[][] = [];
  spans.forEach((s, i) => {
    const prev = spans[i - 1];
    const follows = prev && s.lo > prev.lo + SAME_LINE_PX && s.hi > prev.hi + SAME_LINE_PX;
    if (i > 0 && (follows || !wraps)) lines[lines.length - 1].push(i);
    else lines.push([i]);
  });
  return lines;
}

/** Gives what a fixed frame holds `need` px more of it on one side (less,
 * when negative): the padding gives it in whole pixels, down to none, and
 * the edge moves for the rest, never past the one across from it. */
function reach(f: Fit, side: "lo" | "hi", need: number): void {
  if (side === "lo") {
    const take = Math.min(f.padLo, Math.round(need));
    f.padLo -= take;
    f.lo = Math.min(f.lo - (need - take), f.hi);
  } else {
    const take = Math.min(f.padHi, Math.round(need));
    f.padHi -= take;
    f.hi = Math.max(f.hi + need - take, f.lo);
  }
}

/** A frame that hugs `content`, with the padding it has. */
const fitHug = ({ padLo, padHi }: Fit, content: Span): Fit => ({
  lo: content.lo - padLo,
  hi: content.hi + padHi,
  padLo,
  padHi,
});

/** A frame of a fixed length that puts `content` where it is when it is held
 * at `point`: Figma's own frame, when that does. */
function fitFixed(figma: Fit, content: Span, point: GroupAxisPoint): Fit {
  const out = { ...figma };
  const inner = innerOf(figma);
  const off = pointOf(content, point) - pointOf(inner, point);
  if (Math.abs(off) <= NEAR_PX) return out;
  if (point === "start") reach(out, "lo", -off);
  else if (point === "end") reach(out, "hi", off);
  // The middle moves half as far as a side does.
  else reach(out, off < 0 ? "lo" : "hi", 2 * Math.abs(off));
  return out;
}

/** Widens a frame until its inside covers `span`. */
function cover(f: Fit, span: Span): void {
  const inner = innerOf(f);
  if (span.lo < inner.lo) reach(f, "lo", inner.lo - span.lo);
  if (span.hi > inner.hi) reach(f, "hi", span.hi - inner.hi);
}

const POINTS: GroupAxisPoint[] = ["start", "center", "end"];

/** Figma's alignment, unless what paints lines up clearly better on another
 * one. Lines are read each on their own. */
function alignmentOf(lines: Span[][], figma: GroupAxisPoint): GroupAxisPoint {
  const spread = (point: GroupAxisPoint) =>
    Math.max(
      ...lines.map((line) => {
        const at = line.map((s) => pointOf(s, point));
        return Math.max(...at) - Math.min(...at);
      }),
    );
  const best = POINTS.reduce((a, b) => (spread(b) < spread(a) ? b : a));
  return spread(figma) <= spread(best) + NEAR_PX ? figma : best;
}

/** The box a line of children takes across the stack: as thick as its
 * thickest, held at the point they line up on. */
function lineBox(line: Span[], align: GroupAxisPoint): Span {
  const at = line.map((s) => pointOf(s, align));
  const mid = (Math.min(...at) + Math.max(...at)) / 2;
  return heldAt(align, { lo: mid, hi: mid }, Math.max(...line.map(lengthOf)));
}

/** The stacks with their numbers fitted, in the order they came: innermost
 * first, each after the stacks it holds. `paints` gives the box a field
 * paints in, as a stack in that direction would place it. */
export function fitStacks(
  stacks: FrameToFit[],
  paints: (ref: string, vertical: boolean) => Rect,
): LayoutGroup[] {
  const fits = new Map<string, { x: Fit; y: Fit }>();
  const out = new Map<string, LayoutGroup>();

  for (const { group: g, frame } of stacks) {
    const vertical = g.direction === "vertical";
    const mainAxis = vertical ? "y" : "x";
    const crossAxis = vertical ? "x" : "y";
    const pad = axisPadOf(g);
    const mainFigma = {
      ...spanOf(frame, mainAxis),
      padLo: pad.mainStart,
      padHi: pad.mainEnd,
    };
    const crossFigma = {
      ...spanOf(frame, crossAxis),
      padLo: pad.crossStart,
      padHi: pad.crossEnd,
    };
    const spans = g.children.map((ref) => {
      const nested = parseGroupChildRef(ref);
      if (nested !== null) {
        const f = fits.get(nested)!;
        return { main: f[mainAxis] as Span, cross: f[crossAxis] as Span };
      }
      const r = paints(ref, vertical);
      return { main: spanOf(r, mainAxis), cross: spanOf(r, crossAxis) };
    });
    const lines = linesOf(
      spans.map((s) => s.main),
      Boolean(g.wrap),
    );

    // Along the stack.
    const spaces = lines.flatMap((line) =>
      line.slice(1).map((at, i) => spans[at].main.lo - spans[line[i]].main.hi),
    );
    const gap = spacing(spaces, g.gap, Math.max(...lines.map((l) => l.length)) - 1);
    const lengths = lines.map(
      (line) =>
        line.reduce((sum, at) => sum + lengthOf(spans[at].main), 0) + gap * (line.length - 1),
    );
    const longest = Math.max(...lengths);
    const painted = {
      lo: Math.min(...spans.map((s) => s.main.lo)),
      hi: Math.max(...spans.map((s) => s.main.hi)),
    };
    const content = heldAt(g.anchor, painted, longest);
    let main: Fit;
    if (g.mainSize === undefined) main = fitHug(mainFigma, content);
    else {
      main = fitFixed(mainFigma, content, g.anchor);
      // A line longer than the frame would break where Figma's doesn't.
      if (g.wrap) cover(main, content);
    }

    // Across it. A child that fills takes the frame's own length there, so
    // it has no say in how the rest line up.
    const fill = new Set(g.fill ?? []);
    const loose = lines
      .map((line) => line.filter((at) => !fill.has(g.children[at])).map((at) => spans[at].cross))
      .filter((line) => line.length);
    const align = loose.length ? alignmentOf(loose, g.align) : g.align;
    const boxes = loose.map((line) => lineBox(line, align));
    const figmaGap = g.lineGap ?? g.gap;
    // With one line there is no space to read yet. The next line belongs
    // where Figma would put it, so what this one paints past Figma's comes
    // off the gap.
    const lineSpaces =
      boxes.length === 1 && frame.line !== undefined
        ? [figmaGap + frame.line - lengthOf(boxes[0])]
        : boxes.slice(1).map((b, i) => b.lo - boxes[i].hi);
    const lineGap = spacing(lineSpaces, figmaGap, Math.max(1, boxes.length - 1));
    const cross = { ...crossFigma };
    if (boxes.length) {
      const block = heldAt(
        align,
        { lo: boxes[0].lo, hi: boxes[boxes.length - 1].hi },
        boxes.reduce((sum, b) => sum + lengthOf(b), 0) + lineGap * (boxes.length - 1),
      );
      Object.assign(
        cross,
        g.hugCross ? fitHug(crossFigma, block) : fitFixed(crossFigma, block, align),
      );
    }
    g.children.forEach((ref, at) => fill.has(ref) && cover(cross, spans[at].cross));

    fits.set(g.id, vertical ? { x: cross, y: main } : { x: main, y: cross });
    out.set(g.id, withPatch(g, { gap, align, ...(g.wrap ? { lineGap } : {}) }));
  }

  // A child that fills has the frame's inside for its own frame. What it
  // holds stays where it is, so its padding takes up the difference.
  for (const { group: g } of stacks) {
    const axis = g.direction === "vertical" ? "x" : "y";
    for (const ref of g.fill ?? []) {
      const child = fits.get(parseGroupChildRef(ref) ?? "");
      if (!child) continue;
      const frame = innerOf(fits.get(g.id)![axis]);
      const inner = innerOf(child[axis]);
      child[axis] = {
        ...frame,
        padLo: Math.max(0, inner.lo - frame.lo),
        padHi: Math.max(0, frame.hi - inner.hi),
      };
    }
  }

  return syncFills(
    stacks.map(({ group }) => {
      const g = out.get(group.id)!;
      const { x, y } = fits.get(group.id)!;
      const held = holdStill(g, {
        x: x.lo,
        y: y.lo,
        width: lengthOf(x),
        height: lengthOf(y),
      });
      return withPatch(g, {
        x: px(held.x),
        y: px(held.y),
        crossSize: px(held.crossSize),
        ...(g.mainSize === undefined
          ? {}
          : { mainSize: px(lengthOf(g.direction === "vertical" ? y : x)) }),
        ...paddingPatch({
          top: px(y.padLo),
          right: px(x.padHi),
          bottom: px(y.padHi),
          left: px(x.padLo),
        }),
      });
    }),
  );
}
