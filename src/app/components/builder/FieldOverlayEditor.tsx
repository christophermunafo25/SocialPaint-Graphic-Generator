import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { BrandKit, LayoutGroup, TemplateField } from "@/lib/types";
import { groupChildRef, isFreeGroup, parseGroupChildRef } from "@/lib/types";
import { useDataUrl } from "@/lib/render/useDataUrl";
import { useBrand } from "@/lib/brand/BrandContext";
import { fieldsFontUsage, loadGoogleFonts } from "@/lib/render/fonts";
import { fitText } from "@/lib/render/autoFit";
import { memberValue } from "@/lib/templates/joinedLine";
import {
  groupFieldKeys,
  outermostGroupOf,
  stackLineIndexes,
  type LayoutResult,
  type Rect,
} from "@/lib/render/layout";
import { resolveFieldStyle } from "@/lib/brand/resolveStyle";
import {
  blendModeCss,
  cornerRadiusCss,
  DEFAULT_FILL_HEX,
  FieldBoxContent,
  GrainOverlay,
} from "../SchemaRenderer";
import { clipPathFor } from "@/lib/render/clip";
import { isFineLine, isThinSide } from "@/lib/render/thinRect";
import { movedPlace, savedBox, savedSize } from "@/lib/templates/rescale";
import { innerShadowFrames, noiseEffects, readEffects } from "@/lib/render/effects";
import type { FieldEffect } from "@/lib/types";
import { ErrorBoundary, FieldCrashFallback } from "../ErrorBoundary";
import { PALETTE_MIME, isTypingTarget, paintOrder, type BuilderTool } from "./fieldOps";
import { selectedFieldIds, selectedGroupIds } from "./groupOps";
import { chainOf, clickTarget, parentOf, reorderIndex, stepIn } from "./selectDepth";
import { cancelActiveGesture, startDrag } from "./canvasGesture";

interface FieldOverlayEditorProps {
  canvasWidth: number;
  canvasHeight: number;
  backgroundUrl: string;
  /** Canvas base fill (schemaBackgroundCss) — under the background image. */
  backgroundCss?: string;
  /** The look's canvas effects: an inner shadow over the background and
   * grain over every field, as the export paints them. */
  canvasEffects?: FieldEffect[];
  fields: TemplateField[];
  /** Groups over the fields — plain or auto-layout (may be empty). */
  groups: LayoutGroup[];
  /** The builder's layout pass over the current draft: computed rects for
   * grouped children, group frames, and shrink-adjusted font sizes. */
  layout: LayoutResult;
  /** Preview values painted instead of placeholders (the inspector's
   * worst-case preview). Must be the same values the layout pass ran on. */
  values?: import("@/lib/types").FieldValues;
  /** A just-created group: its frame flashes so the admin sees what the
   * grouping actually produced. */
  flashGroupId?: string | null;
  /** Groups currently outgrowing the canvas — their frames flag it. */
  overflowGroupIds: string[];
  /** Selection entries are field ids or "group:<id>" refs. */
  selectedIds: string[];
  onSelect(ids: string[]): void;
  onChange(fields: TemplateField[]): void;
  /** Commit a move of the whole selection — loose fields at their new
   * geometry, plus a delta for every selected group (the builder decides
   * what that delta writes to: a stack's anchor, or a plain group's
   * children). ONE call, so a mixed selection is one undo entry. */
  onMoveSelection(move: {
    fields: Array<{ id: string } & Partial<TemplateField>>;
    groupIds: string[];
    dx: number;
    dy: number;
  }): void;
  /** Commit a stack-order change from a child drag. */
  onReorderChildren(id: string, children: string[]): void;
  /** The active tool. Move marquee-selects on empty canvas; every other
   * tool draws its own element there. */
  tool: BuilderTool;
  /** The admin drew (or clicked) a box with a draw tool active. The tool
   * says which element the box becomes. */
  onDraw(
    rect: { x: number; y: number; width: number; height: number },
    tool: BuilderTool,
    /** True when the gesture was a click, not a drag — the caller sizes the
     * element itself rather than using this (default-sized) rect. */
    fromClick: boolean,
  ): void;
  /** Primary path: a palette element was dropped at a canvas point. */
  onDropElement(paletteId: string, at: { x: number; y: number }): void;
  /** Image files dragged from disk (or another app) onto the canvas. */
  onDropFiles(files: File[], at: { x: number; y: number }): void;
  /** Right-click on a field (id), a group frame ("group:<id>"), or empty
   * canvas (null, with canvas point). */
  onContextMenu(
    pos: { x: number; y: number },
    fieldId: string | null,
    canvasPoint: { x: number; y: number },
  ): void;
  /** Double-click on a member-editable element: the text an admin can change
   * there is its NAME, which lives in the inspector — focus it. */
  onRequestLabelFocus(fieldId: string): void;
  /** Enter on a selected fixed text: edit it in place, as a double-click
   * does. A new object for each press. */
  editRequest?: { id: string; at: number } | null;
  /** Filled with the view commands while mounted, so the top bar's zoom
   * readout can drive the same code the shortcuts do. */
  apiRef?: React.MutableRefObject<CanvasViewApi | null>;
  /** Reports the current scale up for the readout. Must be stable. */
  onScaleChange?(scale: number): void;
  /** Session key for remembering zoom and pan (the template id). */
  viewKey?: string;
  /** Room to leave around the artboard at fit, per side, for what floats
   * over the view (the builder stage's variations, tools and selects).
   * Absent, FIT_MARGIN_PX on every side. Must be stable. */
  fitInsets?: { top: number; right: number; bottom: number; left: number };
  /** Elements the admin has locked or hidden FOR THIS SESSION. Locked ones
   * refuse selection and drags on the canvas; hidden ones are left out of
   * the canvas view. Neither reaches the schema, the layout pass, the
   * preview, or the export — this is an editing aid, nothing more. */
  lockedIds?: Set<string>;
  hiddenIds?: Set<string>;
  /** One line shown on an otherwise empty artboard, pointing at the ways in.
   * Omitted the moment there is anything on the canvas. */
  emptyHint?: string;
  /** Paint-time appearance hook: what each element LOOKS like on this
   * canvas, without touching what it IS. The builder hands in the selected
   * variation's merge (applyVariant), so a colourway shows in the editable
   * frame while every geometry write still lands on the shared base field.
   * Absent: elements paint exactly as authored. */
  appearanceOf?(field: TemplateField): TemplateField;
  /** The floating selection toolbar's CONTENT. The builder owns what the
   * buttons do; the editor owns where the thing sits, because only the
   * editor knows the selection's geometry, the zoom, and the pan. Rendered
   * only when something is selected and no gesture is live. */
  selectionToolbar?: React.ReactNode;
  /** Commit a multi-selection transform — scaled or rotated field geometry
   * plus any stack anchors that travelled — in ONE draft write, so the whole
   * gesture is a single undo entry. */
  onTransformSelection(next: {
    fields: Array<{ id: string } & Partial<TemplateField>>;
    groups: Array<{ id: string } & Partial<LayoutGroup>>;
  }): void;
}

interface DrawState {
  startX: number;
  startY: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Live geometry while a gesture is in progress. The draft (and therefore
 * history and autosave) is untouched until the gesture ends: overrides hold
 * the per-frame truth, one state write per frame, and the commit on release
 * writes exactly what was last rendered — mid-drag IS what you get. */
interface GestureFrame {
  kind: "move" | "resize" | "rotate" | "groupMove" | "reorder";
  overrides: Map<string, Partial<TemplateField>>;
  guides: Guide[];
  /** groupMove: every listed group frame and member field translates live. */
  groupDelta?: { groupIds: Set<string>; fieldIds: Set<string>; dx: number; dy: number };
  /** reorder: the dragged child's main-axis offset (vertical: dy). */
  reorderDelta?: { fieldId: string; dx: number; dy: number };
  /** Multi-selection transform: stack anchors that travelled, so their
   * frames follow the scale or the rotation live. */
  groupFrames?: Map<string, { x: number; y: number }>;
}

interface Guide {
  axis: "v" | "h";
  /** Canvas-space position of the line. */
  pos: number;
}

/** A Mac keyboard: Cmd where others press Ctrl. */
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** Smallest committable box edge, canvas px. Applied live during the drag
 * (computed from the start rect, so the cursor picks the edge back up on the
 * way out — no jump at release). */
const MIN_SIZE = 16;
/** How short a drag can make a side that is `px` long. One already under the
 * minimum, a line's thickness, can go down to a pixel and never has to grow:
 * held to the minimum, a line became a bar when its end was dragged. */
const leastSide = (px: number): number => (px < MIN_SIZE ? Math.min(px, 1) : MIN_SIZE);
/** How far down a drag can scale these sides together. The shortest decides,
 * but one already under the minimum doesn't hold the others back. */
const leastScale = (sides: number[]): number => {
  const held = sides.filter((px) => px >= MIN_SIZE);
  const px = held.length ? Math.min(...held) : Math.max(...sides);
  return leastSide(px) / px;
};
/** Snap capture distance in screen px (converted per-frame to canvas px). */
const SNAP_SCREEN_PX = 6;
/** Movement below this many screen px is a click, not a drag. */
const DRAG_THRESHOLD_PX = 3;
/** A move can bleed past the canvas edge, but this much of the selection
 * must stay inside — an element can never be dragged fully out of reach.
 * Clamped live during the drag, so what shows is what commits. */
const MIN_VISIBLE = 24;
/** Below this box size on screen (px), the mid-edge handles crowd the
 * corners and the body — only the corner handles render. */
const HANDLE_CROWD_PX = 28;

/** Scale is the single source of truth for the view: 1 means one canvas
 * pixel per screen pixel. The floor takes a billboard-sized canvas down to a
 * whole-artboard overview; the ceiling is per-pixel work. Fit is a computed
 * target inside this range, never its floor. */
const MIN_SCALE = 0.02;
const MAX_SCALE = 32;
const ZOOM_STEP = 1.25;
/** Pasteboard showing around the artboard at fit — the margin that makes the
 * artboard read as an object floating on a surface. */
const FIT_MARGIN_PX = 24;
/** The pan can push the artboard almost off the view, never entirely: this
 * much of it stays inside. The same promise MIN_VISIBLE makes for elements,
 * made for the artboard itself. */
const PAN_KEEP_PX = 80;

/** The whole view, in one value: how big the artboard renders, and where its
 * top-left corner sits inside the viewport (screen px). */
interface View {
  scale: number;
  x: number;
  y: number;
}

const clampScale = (s: number): number => Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));

/** Session-scoped view memory, keyed by template. Zoom and pan are view
 * state, never template state — this keeps a mode switch (edit → preview →
 * edit) from throwing away where the admin was working. */
function readStoredView(key: string | undefined): View | null {
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(`sp-builder-view:${key}`);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<View>;
    if (![v.scale, v.x, v.y].every((n) => typeof n === "number" && Number.isFinite(n))) return null;
    return { scale: clampScale(v.scale!), x: v.x!, y: v.y! };
  } catch {
    return null;
  }
}

function writeStoredView(key: string | undefined, v: View): void {
  if (!key) return;
  try {
    sessionStorage.setItem(`sp-builder-view:${key}`, JSON.stringify(v));
  } catch {
    // persistence is best-effort
  }
}

/** The view commands, handed up so the top bar can carry them — that is how
 * they become discoverable. Shortcuts stay bound inside the editor. */
export interface CanvasViewApi {
  zoomIn(): void;
  zoomOut(): void;
  /** True 100%: one canvas pixel per screen pixel. */
  zoomActual(): void;
  fit(): void;
  zoomToSelection(): void;
}

/** Invisible resize strips along each border: the whole edge is grabbable,
 * Figma-style, whatever size the box is — the visible dots are wayfinding,
 * not the hit target. Inset from the ends so the corner dots win corners. */
const EDGE_STRIPS: Array<{
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
  cursor: string;
  style: React.CSSProperties;
}> = [
  { dx: 0, dy: -1, cursor: "ns-resize", style: { left: 8, right: 8, top: -5, height: 10 } },
  { dx: 0, dy: 1, cursor: "ns-resize", style: { left: 8, right: 8, bottom: -5, height: 10 } },
  { dx: -1, dy: 0, cursor: "ew-resize", style: { top: 8, bottom: 8, left: -5, width: 10 } },
  { dx: 1, dy: 0, cursor: "ew-resize", style: { top: 8, bottom: 8, right: -5, width: 10 } },
];

/** Do two axis-aligned canvas rects overlap? The marquee's whole hit test. */
function rectsIntersect(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Handle direction → the cursor that whole gesture forces on the document. */
const RESIZE_CURSOR: Record<string, string> = {
  "-1,-1": "nwse-resize",
  "0,-1": "ns-resize",
  "1,-1": "nesw-resize",
  "1,0": "ew-resize",
  "1,1": "nwse-resize",
  "0,1": "ns-resize",
  "-1,1": "nesw-resize",
  "-1,0": "ew-resize",
};

/** Two presses on the same element inside this window are a double-click.
 * It is detected here rather than with a `dblclick` handler because a drag
 * captures the pointer on the ARTBOARD, and pointer capture retargets the
 * browser's synthesized click and dblclick to the capture element — so a
 * dblclick bound to the element itself never fires. Verified: neither
 * in-place text editing nor focus-the-name reached their handlers. */
const DOUBLE_CLICK_MS = 400;

/** Rotate zones sit just OUTSIDE each corner, in the manner of every mature
 * editor: the resize handle keeps the corner itself and the rotate target is
 * the L of space beyond it — a far bigger target than a floating stem, and
 * one that cannot collide with the name chip. */
const ROTATE_ZONE_PX = 20;

/** Clearance between the selection and the floating toolbar. Comfortably
 * more than the rotate zones' reach, so the toolbar can never sit on one. */
const TOOLBAR_GAP_PX = ROTATE_ZONE_PX + 12;
/** How close the toolbar may come to the viewport edge before it is pushed
 * back in — and the threshold below which it flips under the selection. */
const TOOLBAR_EDGE_PX = 8;

const RESIZE_DIRS: Array<{ dx: -1 | 0 | 1; dy: -1 | 0 | 1; cursor: string }> = [
  { dx: -1, dy: -1, cursor: "nwse-resize" },
  { dx: 0, dy: -1, cursor: "ns-resize" },
  { dx: 1, dy: -1, cursor: "nesw-resize" },
  { dx: 1, dy: 0, cursor: "ew-resize" },
  { dx: 1, dy: 1, cursor: "nwse-resize" },
  { dx: 0, dy: 1, cursor: "ns-resize" },
  { dx: -1, dy: 1, cursor: "nesw-resize" },
  { dx: -1, dy: 0, cursor: "ew-resize" },
];

/** Editor always works in top-left space; center-anchored fields are
 * normalized on display and denormalized on commit. */
const displayX = (f: TemplateField): number => (f.anchor === "center" ? f.x - f.width / 2 : f.x);
const displayY = (f: TemplateField): number => (f.anchor === "center" ? f.y - f.height / 2 : f.y);
const toAnchorSpace = (
  f: TemplateField,
  tlx: number,
  tly: number,
  w = f.width,
  h = f.height,
): { x: number; y: number } => ({
  x: f.anchor === "center" ? tlx + w / 2 : tlx,
  y: f.anchor === "center" ? tly + h / 2 : tly,
});

/** Whether a canvas-space point falls inside a display rect, rotation
 * included: transform the point into the box's local axes and compare. */
function hitTestRect(
  r: { x: number; y: number; width: number; height: number },
  rotation: number | undefined,
  p: { x: number; y: number },
): boolean {
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  const rad = ((rotation ?? 0) * Math.PI) / 180;
  const dx0 = p.x - cx;
  const dy0 = p.y - cy;
  const dx = Math.cos(rad) * dx0 + Math.sin(rad) * dy0;
  const dy = -Math.sin(rad) * dx0 + Math.cos(rad) * dy0;
  return Math.abs(dx) <= r.width / 2 && Math.abs(dy) <= r.height / 2;
}

/** Snap one axis of a moving span: try its start / center / end against the
 * targets, take the closest hit inside the threshold, and report the line. */
function snapAxis(
  lo: number,
  hi: number,
  targets: number[],
  thresh: number,
): { adjust: number; guide: number | null } {
  const cands = [lo, (lo + hi) / 2, hi];
  let best = Infinity;
  let adjust = 0;
  let guide: number | null = null;
  for (const t of targets) {
    for (const c of cands) {
      const d = t - c;
      if (Math.abs(d) < Math.abs(best)) {
        best = d;
        adjust = d;
        guide = t;
      }
    }
  }
  if (Math.abs(best) > thresh) return { adjust: 0, guide: null };
  return { adjust, guide };
}

/** Memoized so only fields whose geometry is actually changing re-render
 * their content per frame (text measurement isn't free). */
const FieldContent = React.memo(FieldBoxContent);
const same = (f: TemplateField): TemplateField => f;

/** The four corner rotate zones. They sit just OUTSIDE the box, so the
 * corner itself still belongs to the resize handle and the rotate target is
 * the generous L of space beyond it — replacing the old 16px stem floating
 * above the box, which was both a small target and the thing the name chip
 * kept colliding with. Rendered BEFORE the resize handles so the handles win
 * where the two overlap. */
function RotateZones({ onRotate }: { onRotate(e: React.PointerEvent): void }) {
  const corners: Array<{ key: string; style: React.CSSProperties }> = [
    { key: "tl", style: { left: -ROTATE_ZONE_PX, top: -ROTATE_ZONE_PX } },
    { key: "tr", style: { right: -ROTATE_ZONE_PX, top: -ROTATE_ZONE_PX } },
    { key: "br", style: { right: -ROTATE_ZONE_PX, bottom: -ROTATE_ZONE_PX } },
    { key: "bl", style: { left: -ROTATE_ZONE_PX, bottom: -ROTATE_ZONE_PX } },
  ];
  return (
    <>
      {corners.map(({ key, style }) => (
        <div
          key={key}
          title="Rotate (shift snaps to 15°)"
          aria-hidden="true"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            onRotate(e);
          }}
          style={{
            position: "absolute",
            width: ROTATE_ZONE_PX * 2,
            height: ROTATE_ZONE_PX * 2,
            cursor: "grab",
            pointerEvents: "auto",
            ...style,
          }}
        />
      ))}
    </>
  );
}

/** The eight resize dots. The dot is wayfinding; the hit target is the
 * 14px box around it (and, on an element, the edge strips). */
function ResizeHandles({
  dirs,
  onResize,
}: {
  dirs: Array<{ dx: -1 | 0 | 1; dy: -1 | 0 | 1; cursor: string }>;
  onResize(e: React.PointerEvent, dx: -1 | 0 | 1, dy: -1 | 0 | 1): void;
}) {
  return (
    <>
      {dirs.map(({ dx, dy, cursor }) => (
        <div
          key={`${dx},${dy}`}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            onResize(e, dx, dy);
          }}
          style={{
            position: "absolute",
            left: `${(dx + 1) * 50}%`,
            top: `${(dy + 1) * 50}%`,
            transform: "translate(-50%, -50%)",
            width: 14,
            height: 14,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor,
            pointerEvents: "auto",
          }}
        >
          {/* Canvas selection spec: 7 squares, white on a 1 editor/selection
          edge, in both themes. */}
          <span
            style={{
              boxSizing: "border-box",
              width: 7,
              height: 7,
              background: "var(--text-on-color)",
              border: "var(--stroke-hairline) solid var(--editor-selection)",
            }}
          />
        </div>
      ))}
    </>
  );
}

/** In-place editing for a FIXED text element's content (double-click to
 * enter). A contentEditable mirror of TextFieldBox's own <p> — same resolved
 * face, size fitting, alignment, spacing — so entering and leaving edit mode
 * moves nothing. Commits ONCE on exit (blur or Enter): one undo entry per
 * editing session. Escape reverts and exits. */
function InlineTextEditor({
  field,
  brandKit,
  scale,
  onCommit,
  onExit,
}: {
  field: TemplateField;
  brandKit: BrandKit | null;
  scale: number;
  onCommit(text: string): void;
  onExit(): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const original = field.staticValue ?? "";
  /** Mirrors the DOM text purely so font fitting recomputes per keystroke —
   * the contentEditable itself stays uncontrolled. */
  const [text, setText] = useState(original);
  const cancelled = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, []);

  const style = resolveFieldStyle(field, brandKit);
  const singleLine = field.type !== "multiline";
  const shown = text || " ";
  const fontSize = fitText(
    { ...style, multiline: !singleLine, width: field.width, height: field.height },
    shown,
  ).fontSizePx;
  const brandHex = style.colorKey
    ? brandKit?.colors.find((c) => c.key === style.colorKey)?.hex
    : undefined;
  const color = brandHex ?? style.colorHex ?? DEFAULT_FILL_HEX;
  const justify =
    field.align === "center" ? "center" : field.align === "right" ? "flex-end" : "flex-start";
  const alignItems =
    field.verticalAlign === "top"
      ? "flex-start"
      : field.verticalAlign === "bottom"
        ? "flex-end"
        : "center";

  const finish = (commit: boolean) => {
    if (cancelled.current) return;
    cancelled.current = true;
    if (commit) {
      const next = ref.current?.innerText ?? text;
      if (next !== original) onCommit(next);
    }
    onExit();
  };

  return (
    // Never clipped to the box, as the renderer never clips text: letters
    // hang past a tight line, and a long line runs past its end.
    <div style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          width: field.width,
          height: field.height,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          display: "flex",
          alignItems,
          justifyContent: justify,
        }}
      >
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label={`Edit ${field.label} content`}
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onInput={(e) => setText((e.target as HTMLElement).innerText)}
          onKeyDown={(e) => {
            // Every key belongs to the editor — the builder's shortcuts
            // (Delete, ⌘Z, Escape-deselect) must not fire while typing.
            e.stopPropagation();
            if (e.key === "Escape") {
              e.preventDefault();
              finish(false);
            } else if (e.key === "Enter" && singleLine) {
              e.preventDefault();
              finish(true);
            }
          }}
          onBlur={() => finish(true)}
          style={{
            fontFamily: style.fontFamily ? `"${style.fontFamily}", sans-serif` : "sans-serif",
            fontWeight: style.fontWeight,
            fontStyle: style.fontStyle,
            fontStretch: style.fontStretch,
            fontSize,
            color,
            textAlign: field.align ?? "left",
            textTransform: style.uppercase ? "uppercase" : undefined,
            letterSpacing: style.letterSpacingPx ? `${style.letterSpacingPx}px` : undefined,
            lineHeight: style.lineHeight ?? 1.1,
            whiteSpace: singleLine ? "nowrap" : "pre-wrap",
            wordBreak: singleLine ? undefined : "break-word",
            width: singleLine ? undefined : "100%",
            minWidth: 20,
            margin: 0,
            outline: "none",
            caretColor: "var(--editor-selection)",
            cursor: "text",
          }}
        >
          {original}
        </div>
      </div>
    </div>
  );
}

/** The Creator's design canvas. Every drag — move, the 8 resize
 * handles, rotate, draw-to-create — runs through the shared canvasGesture
 * core: pointer capture, rAF-throttled frames, a click/drag threshold, and
 * clean cancel on Escape/blur/unmount. Geometry writes are REAL per frame
 * (no transform preview): what shows mid-drag is what commits on release,
 * as one undo entry. Smart guides snap to canvas edges/centers and to other
 * elements; ⌘/Ctrl suppresses snapping. Multi-select via shift/⌘-click with
 * group drag. Palette elements drop where released; drawing a box still
 * works as a secondary path. All coordinates commit in canvas pixel space. */
export function FieldOverlayEditor(props: FieldOverlayEditorProps) {
  const {
    canvasWidth,
    canvasHeight,
    backgroundUrl,
    backgroundCss,
    canvasEffects,
    fields,
    groups,
    layout,
    values,
    overflowGroupIds,
    flashGroupId,
    selectedIds,
    onSelect,
    onChange,
    onMoveSelection,
    onReorderChildren,
    tool,
    onDraw,
    onTransformSelection,
    onDropElement,
    onDropFiles,
    onContextMenu,
    onRequestLabelFocus,
    editRequest,
    apiRef,
    onScaleChange,
    viewKey,
    fitInsets,
    lockedIds,
    hiddenIds,
    emptyHint,
    selectionToolbar,
    appearanceOf,
  } = props;
  // Canvas effects, painted as the export paints them: the inner shadow over
  // the background, the grain above the topmost field but under the
  // selection box, marquee and guides.
  const canvasFx = useMemo(() => readEffects(canvasEffects), [canvasEffects]);
  const canvasInner = useMemo(() => innerShadowFrames(canvasFx), [canvasFx]);
  const canvasNoise = useMemo(() => noiseEffects(canvasFx), [canvasFx]);
  const canvasNoiseZ = Math.max(0, ...fields.map((f) => f.zIndex ?? 0)) + 3;
  const { kit } = useBrand();
  /** THE ARTBOARD — every pointer-to-canvas conversion measures against this
   * element, so pan costs the conversion nothing: the element carries the
   * pan as a transform and its bounding rect already reflects it. */
  const containerRef = useRef<HTMLDivElement>(null);
  /** The pan/zoom window the artboard floats in. Everything outside the
   * artboard's own bounds is pasteboard. */
  const viewportRef = useRef<HTMLDivElement>(null);
  /** Scale + pan. Seeded on the first measurement (restored, else fit); the
   * 0.4 is a one-frame placeholder that never reaches a commit. */
  const [view, setView] = useState<View>({ scale: 0.4, x: 0, y: 0 });
  const scale = view.scale;
  /** True while a pan gesture is live — the cursor says so. */
  const [panning, setPanning] = useState(false);
  /** The floating toolbar's own height, measured once it has rendered, so
   * the flip decision uses the real thing rather than a guess. */
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolbarHeight, setToolbarHeight] = useState(36);
  const [draw, setDraw] = useState<DrawState | null>(null);
  /** Rubber-band selection — the Move tool's meaning of a drag on empty
   * canvas, which is where every design tool puts it. */
  const [marquee, setMarquee] = useState<DrawState | null>(null);
  /** Outlines and chips follow the pointer — twelve fields ≠ twelve chips.
   * What is under it: a field, or a group's frame between its children.
   * The outline goes on what a click there would select (selectDepth.ts),
   * so it shows the group until you are working inside it. */
  const [hoverHit, setHoverHit] = useState<string | null>(null);
  const hoverTarget = hoverHit === null ? null : clickTarget(hoverHit, selectedIds, fields, groups);
  const hoveredGroupId = hoverTarget === null ? null : parseGroupChildRef(hoverTarget);
  const hoveredId = hoverTarget !== null && hoveredGroupId === null ? hoverTarget : null;
  /** Group frames, outermost first: a frame inside another paints over it,
   * so a press between a nested group's children lands on that group. */
  const framesByDepth = useMemo(
    () =>
      [...groups].sort(
        (a, b) =>
          chainOf(groupChildRef(a.id), fields, groups).length -
          chainOf(groupChildRef(b.id), fields, groups).length,
      ),
    [groups, fields],
  );
  const [frame, setFrame] = useState<GestureFrame | null>(null);
  /** Fixed text element whose content is being edited in place. */
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => {
    if (editRequest) setEditingId(editRequest.id);
  }, [editRequest]);
  const backgroundDataUrl = useDataUrl(backgroundUrl || undefined).dataUrl;

  // Gesture callbacks fire outside the render cycle; refs keep them reading
  // the current props/scale instead of the closure they were created in.
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onMoveSelectionRef = useRef(onMoveSelection);
  onMoveSelectionRef.current = onMoveSelection;
  const onReorderChildrenRef = useRef(onReorderChildren);
  onReorderChildrenRef.current = onReorderChildren;
  // Owned by commitView (which advances it eagerly), so it is NOT re-synced
  // from the render's `view` the way the other mirrors below are: wheel
  // ticks and repeated clicks arrive faster than React re-renders, and each
  // must step off the last rather than all recomputing from a stale view.
  const viewRef = useRef(view);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const lockedRef = useRef(lockedIds);
  lockedRef.current = lockedIds;
  const hiddenRef = useRef(hiddenIds);
  hiddenRef.current = hiddenIds;
  /** Off-limits to the pointer this session: locked by choice, or hidden and
   * therefore not on screen to aim at. */
  const inert = (id: string): boolean =>
    Boolean(lockedRef.current?.has(id)) || Boolean(hiddenRef.current?.has(id));
  /** The last press, for the double-click detection above. */
  const lastPressRef = useRef<{ id: string; at: number } | null>(null);
  const onDrawRef = useRef(onDraw);
  onDrawRef.current = onDraw;
  const onTransformSelectionRef = useRef(onTransformSelection);
  onTransformSelectionRef.current = onTransformSelection;
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // --- Group lookups -------------------------------------------------------

  /** fieldKey → the group DIRECTLY containing it. */
  const directGroupOf = (fieldKey: string): LayoutGroup | undefined =>
    groupsRef.current.find((g) => g.children.includes(fieldKey));

  const isGrouped = (f: TemplateField): boolean => Boolean(directGroupOf(f.fieldKey));

  /** Whether a STACK owns this field's position. Children of plain groups
   * keep their own — they move and resize like ungrouped fields. */
  const inStack = (f: TemplateField): boolean => {
    const g = directGroupOf(f.fieldKey);
    return Boolean(g && !isFreeGroup(g));
  };

  /** Whether a stack places this element (a field, or a group as
   * `group:<id>`): it has no position of its own to drag, only a slot in
   * the stack. */
  const placedByStack = (id: string): boolean => {
    const p = parentOf(id, fieldsRef.current, groupsRef.current);
    const gid = p === null ? null : parseGroupChildRef(p);
    const g = gid === null ? undefined : groupsRef.current.find((x) => x.id === gid);
    return Boolean(g && !isFreeGroup(g));
  };

  /** A group's frame, the frames inside it and every field it holds: what
   * travels with it when it moves. */
  const subtreeOf = (groupId: string) => {
    const frameIds = new Set<string>();
    const memberIds = new Set<string>();
    const visit = (id: string) => {
      if (frameIds.has(id)) return;
      frameIds.add(id);
      for (const ref of groupsRef.current.find((x) => x.id === id)?.children ?? []) {
        const nested = parseGroupChildRef(ref);
        if (nested !== null) visit(nested);
        else {
          const member = fieldsRef.current.find((x) => x.fieldKey === ref);
          if (member) memberIds.add(member.id);
        }
      }
    };
    visit(groupId);
    return { frameIds, memberIds };
  };

  /** Whether a selected group acts under its own steam when `ids` move or
   * transform: not placed by a stack, and not inside another selected group
   * that carries it (acting on both would double the effect). */
  const actsAlone = (groupId: string, ids: readonly string[]): boolean => {
    const ref = groupChildRef(groupId);
    return (
      !placedByStack(ref) &&
      !chainOf(ref, fieldsRef.current, groupsRef.current)
        .slice(0, -1)
        .some((around) => ids.includes(around))
    );
  };

  /** Is `descendantId` anywhere inside the group `ancestorId`? */
  const contains = (ancestorId: string, descendantId: string): boolean => {
    const seen = new Set<string>();
    const walk = (id: string): boolean => {
      if (id === descendantId) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      const g = groupsRef.current.find((x) => x.id === id);
      if (!g) return false;
      return g.children.some((ref) => {
        const nested = parseGroupChildRef(ref);
        return nested ? walk(nested) : false;
      });
    };
    return groupsRef.current.some((g) => g.id === ancestorId) && walk(ancestorId);
  };

  /** A field's DISPLAY rect in canvas space: the layout pass's output for
   * grouped children, the authored box otherwise. Everything the overlay
   * paints, hits, or snaps against reads through here — one positioning
   * path, same as the renderer. */
  const displayRect = (f: TemplateField): Rect => {
    const r = layoutRef.current.fieldRects.get(f.id);
    return r ?? { x: displayX(f), y: displayY(f), width: f.width, height: f.height };
  };

  // A mode switch or navigation mid-drag must not strand the capture.
  useEffect(() => () => cancelActiveGesture(), []);

  // Editing lives and dies with the selection: selecting anything else (or
  // deleting the field) closes the editor.
  useEffect(() => {
    if (editingId && (selectedIds.length !== 1 || selectedIds[0] !== editingId)) {
      setEditingId(null);
    }
  }, [editingId, selectedIds]);

  // The guard makes this converge in one extra pass: the height only ever
  // settles on the toolbar's real one.
  useLayoutEffect(() => {
    const h = toolbarRef.current?.offsetHeight;
    if (h && h !== toolbarHeight) setToolbarHeight(h);
  }, [toolbarHeight, selectionToolbar]);

  // --- The view: scale and pan --------------------------------------------

  /** Keep the artboard reachable. A pan may push it almost out of sight —
   * that is the point of a pasteboard — but never entirely out of reach. */
  const clampView = useCallback(
    (v: View): View => {
      const vp = viewportRef.current;
      if (!vp) return v;
      const w = vp.clientWidth;
      const h = vp.clientHeight;
      const aw = canvasWidth * v.scale;
      const ah = canvasHeight * v.scale;
      const keepX = Math.min(aw, PAN_KEEP_PX);
      const keepY = Math.min(ah, PAN_KEEP_PX);
      return {
        scale: v.scale,
        x: Math.min(w - keepX, Math.max(keepX - aw, v.x)),
        y: Math.min(h - keepY, Math.max(keepY - ah, v.y)),
      };
    },
    [canvasWidth, canvasHeight],
  );

  /** THE view write — the single place scale or pan changes. */
  const commitView = useCallback(
    (next: View) => {
      const v = clampView(next);
      viewRef.current = v;
      scaleRef.current = v.scale;
      setView(v);
    },
    [clampView],
  );

  /** The view that frames a canvas-space rect, centred, with pasteboard
   * showing around it. Fit is this over the whole artboard — a computed
   * target, not the zoom floor. */
  const viewFraming = useCallback(
    (r: Rect): View | null => {
      const vp = viewportRef.current;
      if (!vp) return null;
      const w = vp.clientWidth;
      const h = vp.clientHeight;
      if (w <= 0 || h <= 0 || r.width <= 0 || r.height <= 0) return null;
      const ins = fitInsets ?? {
        top: FIT_MARGIN_PX,
        right: FIT_MARGIN_PX,
        bottom: FIT_MARGIN_PX,
        left: FIT_MARGIN_PX,
      };
      const innerW = Math.max(1, w - ins.left - ins.right);
      const innerH = Math.max(1, h - ins.top - ins.bottom);
      const s = clampScale(Math.min(innerW / r.width, innerH / r.height));
      return {
        scale: s,
        x: ins.left + innerW / 2 - (r.x + r.width / 2) * s,
        y: ins.top + innerH / 2 - (r.y + r.height / 2) * s,
      };
    },
    [fitInsets],
  );

  const fitView = useCallback(
    (): View | null => viewFraming({ x: 0, y: 0, width: canvasWidth, height: canvasHeight }),
    [viewFraming, canvasWidth, canvasHeight],
  );

  /** Zoom to a scale, holding one point still: whatever sits under the
   * cursor, or the middle of the view for the menu and the shortcuts.
   * Solved directly from the start view every time — nothing accumulates,
   * so repeated ticks cannot drift. */
  const zoomTo = useCallback(
    (next: number, anchor?: { clientX: number; clientY: number }) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const v = viewRef.current;
      const s1 = clampScale(next);
      if (s1 === v.scale) return;
      const rect = vp.getBoundingClientRect();
      const ax = (anchor?.clientX ?? rect.left + vp.clientWidth / 2) - rect.left;
      const ay = (anchor?.clientY ?? rect.top + vp.clientHeight / 2) - rect.top;
      const cx = (ax - v.x) / v.scale;
      const cy = (ay - v.y) / v.scale;
      commitView({ scale: s1, x: ax - cx * s1, y: ay - cy * s1 });
    },
    [commitView],
  );

  const fit = useCallback(() => {
    const v = fitView();
    if (v) commitView(v);
  }, [fitView, commitView]);

  /** The selection's bounding box in canvas space — fields at their DISPLAY
   * rects (so grouped children frame where they actually paint) and group
   * frames at their computed ones. */
  const selectionRect = useCallback((): Rect | null => {
    const spans: Rect[] = [];
    for (const f of fieldsRef.current) {
      if (selectedIdsRef.current.includes(f.id)) spans.push(displayRect(f));
    }
    for (const gid of selectedGroupIds(selectedIdsRef.current)) {
      const r = layoutRef.current.groupRects.get(gid);
      if (r) spans.push(r);
    }
    if (!spans.length) return null;
    const l = Math.min(...spans.map((r) => r.x));
    const t = Math.min(...spans.map((r) => r.y));
    const rr = Math.max(...spans.map((r) => r.x + r.width));
    const b = Math.max(...spans.map((r) => r.y + r.height));
    // displayRect reads through refs, so this needs no dependencies.
    return { x: l, y: t, width: rr - l, height: b - t };
  }, []);

  /** ⇧2. Nothing selected is not an error — frame the whole artboard. */
  const zoomToSelection = useCallback(() => {
    const r = selectionRect();
    const v = r ? viewFraming(r) : fitView();
    if (v) commitView(v);
  }, [selectionRect, viewFraming, fitView, commitView]);

  // First measurement seeds the view; later ones only re-seat it, so
  // resizing a rail moves the artboard rather than re-framing it.
  const seededRef = useRef(false);
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      // A zero extent (hidden ancestor, first paint) would make scale 0 and
      // poison every pointer-to-canvas conversion with Infinity/NaN.
      if (el.clientWidth <= 0 || el.clientHeight <= 0) return;
      if (!seededRef.current) {
        seededRef.current = true;
        const restored = readStoredView(viewKey);
        const next = restored ?? fitView();
        if (next) commitView(next);
        return;
      }
      commitView(viewRef.current);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitView, commitView, viewKey]);

  // New canvas dimensions (an import brings its own) invalidate the framing.
  const dimsRef = useRef(`${canvasWidth}x${canvasHeight}`);
  useEffect(() => {
    const key = `${canvasWidth}x${canvasHeight}`;
    if (dimsRef.current === key) return;
    dimsRef.current = key;
    fit();
  }, [canvasWidth, canvasHeight, fit]);

  // Remember where the admin was working, per template, for this session —
  // debounced, because a pan writes a new view every frame.
  useEffect(() => {
    if (!viewKey || !seededRef.current) return;
    const t = window.setTimeout(() => writeStoredView(viewKey, view), 250);
    return () => window.clearTimeout(t);
  }, [view, viewKey]);

  useEffect(() => {
    onScaleChange?.(view.scale);
  }, [view.scale, onScaleChange]);

  useEffect(() => {
    if (!apiRef) return;
    const ref = apiRef;
    ref.current = {
      zoomIn: () => zoomTo(viewRef.current.scale * ZOOM_STEP),
      zoomOut: () => zoomTo(viewRef.current.scale / ZOOM_STEP),
      zoomActual: () => zoomTo(1),
      fit,
      zoomToSelection,
    };
    return () => {
      ref.current = null;
    };
  }, [apiRef, zoomTo, fit, zoomToSelection]);

  // View shortcuts. ⌘0 is TRUE 100% — fit moved to ⇧1, which is where a
  // design tool puts it, and ⇧2 frames the selection. Preventing the
  // default takes the browser's own page zoom out of the way.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      if (e.altKey) return;
      if (e.metaKey || e.ctrlKey) {
        if (e.key === "0") {
          e.preventDefault();
          zoomTo(1);
        } else if (e.key === "=" || e.key === "+") {
          e.preventDefault();
          zoomTo(viewRef.current.scale * ZOOM_STEP);
        } else if (e.key === "-" || e.key === "_") {
          e.preventDefault();
          zoomTo(viewRef.current.scale / ZOOM_STEP);
        }
        return;
      }
      // Matched on e.code: shift-1 and shift-2 are "!" and "@" on a US
      // layout and something else again elsewhere, but the KEYS are these.
      if (!e.shiftKey) return;
      if (e.code === "Digit1") {
        e.preventDefault();
        fit();
      } else if (e.code === "Digit2") {
        e.preventDefault();
        zoomToSelection();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomTo, fit, zoomToSelection]);

  // Wheel: ⌘/ctrl (and trackpad pinch, which arrives as ctrl+wheel) zooms
  // about the pointer; everything else PANS — the pasteboard is a surface
  // being moved, not a document being scrolled. Registered natively because
  // React's onWheel is passive and cannot preventDefault.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        zoomTo(viewRef.current.scale * Math.exp(-e.deltaY / 240), e);
        return;
      }
      // deltaMode 1 is lines, 2 is pages — normalise both to pixels.
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vp.clientHeight : 1;
      const v = viewRef.current;
      commitView({ scale: v.scale, x: v.x - e.deltaX * k, y: v.y - e.deltaY * k });
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, [zoomTo, commitView]);

  /** While a line is typed past the edge of a zoomed-in view, the browser
   * scrolls the viewport to keep the caret in sight. Taken as a pan, in the
   * same frame, so `view` stays the only thing that places the artboard. It
   * stops at the artboard's own edge, where the line is cut: Safari goes on
   * scrolling by where that edge was before the pan. */
  const panByScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const vp = e.currentTarget;
    if (editingId === null || (!vp.scrollLeft && !vp.scrollTop)) return;
    const v = viewRef.current;
    const beyondX = Math.max(0, v.x + canvasWidth * v.scale - vp.clientWidth);
    const beyondY = Math.max(0, v.y + canvasHeight * v.scale - vp.clientHeight);
    const x = v.x - Math.min(vp.scrollLeft, beyondX);
    const y = v.y - Math.min(vp.scrollTop, beyondY);
    flushSync(() => commitView({ scale: v.scale, x, y }));
    vp.scrollLeft = 0;
    vp.scrollTop = 0;
  };

  // Space-hold arms the pan. Never while typing, and never while a control
  // has focus — space is that control's own activation key.
  const [spacePan, setSpacePan] = useState(false);
  const spacePanRef = useRef(false);
  useEffect(() => {
    const set = (on: boolean) => {
      if (spacePanRef.current === on) return;
      spacePanRef.current = on;
      setSpacePan(on);
    };
    const onDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || isTypingTarget(e)) return;
      const el = document.activeElement;
      if (
        el instanceof HTMLElement &&
        (el.tagName === "BUTTON" || el.tagName === "A" || el.getAttribute("role") === "button")
      ) {
        return;
      }
      e.preventDefault();
      set(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space") set(false);
    };
    const onBlur = () => set(false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  /** A pan is a gesture like any other: one at a time, pointer-captured,
   * rAF-throttled, and it dies cleanly on Escape or a lost window. */
  const beginPan = (e: React.PointerEvent) => {
    const start = viewRef.current;
    setPanning(true);
    startDrag(e.nativeEvent, viewportRef.current!, {
      threshold: 0,
      cursor: "grabbing",
      onMove: (dx, dy) =>
        commitView({ scale: viewRef.current.scale, x: start.x + dx, y: start.y + dy }),
      onEnd: () => setPanning(false),
      onCancel: () => {
        setPanning(false);
        commitView(start);
      },
      onTap: () => setPanning(false),
    });
  };

  /** Middle button anywhere, or the left button while space is held. Runs in
   * the CAPTURE phase so it wins over the artboard's own handlers — a
   * space-drag over an element pans, it does not move the element. */
  const panPointerDown = (e: React.PointerEvent): boolean => {
    if (e.button !== 1 && !(e.button === 0 && spacePanRef.current)) return false;
    e.preventDefault();
    e.stopPropagation();
    beginPan(e);
    return true;
  };

  // The edit canvas shows real field content (name/placeholder in the real
  // styling), so the designed typefaces must load here too, not just in
  // preview mode.
  useEffect(() => {
    loadGoogleFonts(fieldsFontUsage(fields, kit));
  }, [fields, kit]);

  const toCanvas = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const rect = containerRef.current!.getBoundingClientRect();
      const s = scaleRef.current;
      return {
        x: Math.max(0, Math.min(canvasWidth, (e.clientX - rect.left) / s)),
        y: Math.max(0, Math.min(canvasHeight, (e.clientY - rect.top) / s)),
      };
    },
    [canvasWidth, canvasHeight],
  );

  /** Unclamped variant — rotation needs true angles past the canvas edge. */
  const toCanvasFree = (e: { clientX: number; clientY: number }) => {
    const rect = containerRef.current!.getBoundingClientRect();
    const s = scaleRef.current;
    return { x: (e.clientX - rect.left) / s, y: (e.clientY - rect.top) / s };
  };

  /** Snap targets from every field NOT being dragged, plus the canvas
   * edges and centers. Canvas-space DISPLAY rects (grouped children snap at
   * their computed positions), computed once per gesture. */
  const snapTargets = (excluded: Set<string>) => {
    const v = [0, canvasWidth / 2, canvasWidth];
    const h = [0, canvasHeight / 2, canvasHeight];
    for (const f of fieldsRef.current) {
      if (excluded.has(f.id)) continue;
      const r = displayRect(f);
      v.push(r.x, r.x + r.width / 2, r.x + r.width);
      h.push(r.y, r.y + r.height / 2, r.y + r.height);
    }
    return { v, h };
  };

  /** One commit per gesture = one undo entry. Geometry rounds here and only
   * here (savedBox) — frames stay fractional so slow drags don't
   * stair-step. */
  const commitOverrides = (
    overrides: Map<string, Partial<TemplateField>>,
    extra?: Map<string, Partial<TemplateField>>,
  ) => {
    const next = fieldsRef.current.map((f) => {
      const o = overrides.get(f.id);
      if (!o) return f;
      const merged: TemplateField = { ...f, ...o, ...extra?.get(f.id) };
      Object.assign(merged, savedBox(f, merged));
      if (merged.rotation !== undefined) {
        const deg = Math.round(merged.rotation) % 360;
        merged.rotation = deg === 0 ? undefined : deg;
      }
      return merged;
    });
    onChangeRef.current(next);
  };

  // --- Move (single or group) ----------------------------------------------

  const beginMove = (
    e: React.PointerEvent,
    ids: string[],
    primaryId: string,
    reduceOnTap: boolean,
    // Double-click semantics ride the gesture's tap: pressing an already-sole-
    // selected element starts a move like any press, and only a release UNDER
    // the drag threshold runs the double-click action. Crossing the threshold
    // is a drag — grab, drop, immediately grab again to adjust must move the
    // element, not open the editor.
    tapAction?: () => void,
  ) => {
    // Stack children have COMPUTED positions — a free move can't apply.
    // They drop out of the drag set (their stack travels as a group instead).
    // Plain-group children keep authored positions and move like any field.
    const dragSet = new Set(
      ids.filter((id) => {
        const f = fieldsRef.current.find((x) => x.id === id);
        return f && !inStack(f);
      }),
    );
    const startRects = fieldsRef.current
      .filter((f) => dragSet.has(f.id))
      .map((f) => ({ f, tlx: displayX(f), tly: displayY(f) }));

    // Selected groups travel with the selection. A group a stack places has
    // no position of its own (dragging it re-slots it instead), and one
    // inside another moving group is carried by it: moving both would
    // double the delta.
    const movingGroups = selectedGroupIds(ids)
      .map((id) => groupsRef.current.find((g) => g.id === id))
      .filter((g): g is LayoutGroup => Boolean(g) && !placedByStack(groupChildRef(g!.id)))
      .filter(
        (g) => !selectedGroupIds(ids).some((other) => other !== g.id && contains(other, g.id)),
      );
    // Every frame and member field inside a moving group renders translated.
    const frameIds = new Set<string>();
    const memberIds = new Set<string>();
    for (const g of movingGroups) {
      const visit = (grp: LayoutGroup) => {
        if (frameIds.has(grp.id)) return;
        frameIds.add(grp.id);
        for (const ref of grp.children) {
          const nested = parseGroupChildRef(ref);
          const child = nested ? groupsRef.current.find((x) => x.id === nested) : undefined;
          if (child) visit(child);
        }
      };
      visit(g);
      for (const key of groupFieldKeys(g, groupsRef.current)) {
        const f = fieldsRef.current.find((x) => x.fieldKey === key);
        if (f) memberIds.add(f.id);
      }
    }
    if (!startRects.length && !movingGroups.length) return;

    // The bounding box spans everything travelling — loose fields and group
    // frames alike — so snapping and the stay-on-canvas clamp treat a mixed
    // selection as one object.
    const spans = [
      ...startRects.map((r) => ({
        l: r.tlx,
        t: r.tly,
        r: r.tlx + r.f.width,
        b: r.tly + r.f.height,
      })),
      ...movingGroups.flatMap((g) => {
        const rect = layoutRef.current.groupRects.get(g.id);
        return rect
          ? [{ l: rect.x, t: rect.y, r: rect.x + rect.width, b: rect.y + rect.height }]
          : [];
      }),
    ];
    const bbox = {
      l: Math.min(...spans.map((s) => s.l)),
      t: Math.min(...spans.map((s) => s.t)),
      r: Math.max(...spans.map((s) => s.r)),
      b: Math.max(...spans.map((s) => s.b)),
    };
    const targets = snapTargets(new Set([...dragSet, ...memberIds]));
    let latest: Map<string, Partial<TemplateField>> | null = null;
    let latestDelta = { dx: 0, dy: 0 };
    let snapped = { x: false, y: false };
    /** Where the release leaves a box. A line keeps the fraction of its place
     * (movedPlace), unless it moves alone and a guide says where it stops. */
    const alone = !movingGroups.length && startRects.every(({ f }) => isFineLine(f));
    const released = (f: TemplateField): Partial<TemplateField> => {
      const at = latest!.get(f.id)!;
      const kept = movedPlace(f, latestDelta.dx, latestDelta.dy);
      return { x: alone && snapped.x ? at.x : kept.x, y: alone && snapped.y ? at.y : kept.y };
    };

    startDrag(e.nativeEvent, containerRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: "move",
      onMove: (dx, dy, ev) => {
        const s = scaleRef.current;
        let ddx = dx / s;
        let ddy = dy / s;
        // Shift locks to the dominant axis — re-read from the raw deltas
        // every frame, so the lock follows the pointer's larger travel and
        // releasing shift mid-drag frees both axes again.
        const lockX = ev.shiftKey && Math.abs(dx) < Math.abs(dy);
        const lockY = ev.shiftKey && !lockX;
        if (lockX) ddx = 0;
        if (lockY) ddy = 0;
        const guides: Guide[] = [];
        if (!ev.metaKey && !ev.ctrlKey) {
          const thresh = SNAP_SCREEN_PX / s;
          if (!lockX) {
            const sx = snapAxis(bbox.l + ddx, bbox.r + ddx, targets.v, thresh);
            ddx += sx.adjust;
            if (sx.guide !== null) guides.push({ axis: "v", pos: sx.guide });
          }
          if (!lockY) {
            const sy = snapAxis(bbox.t + ddy, bbox.b + ddy, targets.h, thresh);
            ddy += sy.adjust;
            if (sy.guide !== null) guides.push({ axis: "h", pos: sy.guide });
          }
        }
        // Never lose an element off the canvas: enough of the selection must
        // stay inside to grab it again. Clamped live, so there is no
        // snap-back at release.
        ddx = Math.min(ddx, canvasWidth - MIN_VISIBLE - bbox.l);
        ddx = Math.max(ddx, MIN_VISIBLE - bbox.r);
        ddy = Math.min(ddy, canvasHeight - MIN_VISIBLE - bbox.t);
        ddy = Math.max(ddy, MIN_VISIBLE - bbox.b);
        const overrides = new Map<string, Partial<TemplateField>>();
        for (const r of startRects) {
          overrides.set(r.f.id, toAnchorSpace(r.f, r.tlx + ddx, r.tly + ddy));
        }
        latest = overrides;
        latestDelta = { dx: ddx, dy: ddy };
        snapped = {
          x: guides.some((g) => g.axis === "v"),
          y: guides.some((g) => g.axis === "h"),
        };
        setFrame({
          kind: "move",
          overrides,
          guides,
          groupDelta: movingGroups.length
            ? { groupIds: frameIds, fieldIds: memberIds, dx: ddx, dy: ddy }
            : undefined,
        });
      },
      onEnd: () => {
        setFrame(null);
        if (!latest) return;
        // Fields and groups commit TOGETHER — one draft write, one undo entry,
        // however mixed the selection was.
        onMoveSelectionRef.current({
          fields: startRects.map(({ f }) => ({ id: f.id, ...released(f) })),
          groupIds: movingGroups.map((g) => g.id),
          dx: latestDelta.dx,
          dy: latestDelta.dy,
        });
      },
      onCancel: () => setFrame(null),
      onTap: () => {
        if (tapAction) {
          tapAction();
          return;
        }
        // A plain click on one element of a multi-selection narrows the
        // selection to it — the drag path already handled everything else.
        if (reduceOnTap) onSelectRef.current([primaryId]);
      },
    });
  };

  // --- Child reorder (drag within the stack) -------------------------------

  /** Dragging a stack member (a field, or a nested group as `group:<id>`)
   * re-slots it: on release it lands where its center has travelled to,
   * along the stack, and in a wrapping stack on the nearest line first
   * (reorderIndex). The stack order lives on the group (a third ordering:
   * never the form order, never zIndex). */
  const beginChildReorder = (e: React.PointerEvent, id: string) => {
    const gid = parseGroupChildRef(id);
    const f = gid === null ? fieldsRef.current.find((x) => x.id === id) : undefined;
    const ref = gid !== null ? id : f?.fieldKey;
    if (ref === undefined) return;
    const group = groupsRef.current.find((g) => g.children.includes(ref));
    // Plain-group children have no stack order to drag along: the press
    // routes them to a free move instead.
    if (!group || isFreeGroup(group)) return;
    const vertical = group.direction === "vertical";
    const wrap = Boolean(group.wrap);
    const rectOf = (r: string): Rect | undefined => {
      const nested = parseGroupChildRef(r);
      if (nested !== null) return layoutRef.current.groupRects.get(nested);
      const member = fieldsRef.current.find((x) => x.fieldKey === r);
      return member ? layoutRef.current.fieldRects.get(member.id) : undefined;
    };
    const myRect = rectOf(ref);
    if (!myRect) return;
    const others = group.children
      .filter((r) => r !== ref)
      .map((r) => ({ ref: r, rect: rectOf(r) ?? { x: 0, y: 0, width: 0, height: 0 } }));
    // The lines as the layout broke them, the dragged member included.
    const lineOf = stackLineIndexes(
      group,
      group.children.map((r) => {
        const rect = rectOf(r);
        return rect ? (vertical ? rect.height : rect.width) : 0;
      }),
    );
    // A nested group travels with everything inside it.
    const moving = gid !== null ? subtreeOf(gid) : null;
    let latest = { dx: 0, dy: 0 };

    startDrag(e.nativeEvent, containerRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: "grabbing",
      onMove: (dx, dy) => {
        const s = scaleRef.current;
        // Along the stack; across too where it wraps onto other lines.
        latest = {
          dx: vertical && !wrap ? 0 : dx / s,
          dy: !vertical && !wrap ? 0 : dy / s,
        };
        setFrame({
          kind: "reorder",
          overrides: new Map(),
          guides: [],
          reorderDelta: f ? { fieldId: f.id, ...latest } : undefined,
          groupDelta: moving
            ? { groupIds: moving.frameIds, fieldIds: moving.memberIds, ...latest }
            : undefined,
        });
      },
      onEnd: () => {
        setFrame(null);
        if (!latest.dx && !latest.dy) return;
        const center = {
          x: myRect.x + myRect.width / 2 + latest.dx,
          y: myRect.y + myRect.height / 2 + latest.dy,
        };
        const at = reorderIndex(
          others.map((o) => o.rect),
          center,
          vertical,
          wrap ? lineOf.filter((_, i) => group.children[i] !== ref) : undefined,
        );
        const next = others.map((o) => o.ref);
        next.splice(at, 0, ref);
        if (next.some((r, i) => r !== group.children[i])) {
          onReorderChildrenRef.current(group.id, next);
        }
      },
      onCancel: () => setFrame(null),
    });
  };

  // --- Press: what a click selects, as in Figma ---------------------------

  /** The pointer went down on `hit`: a field's box, or a group's frame
   * between its children. A plain press selects at the depth you are
   * working at (selectDepth.ts). Pressing what is already the sole
   * selection again, quickly, is a double-click: it goes one level in, or
   * on a field edits fixed text in place or sends a member field's NAME to
   * the inspector. Shift adds or removes. Cmd (Ctrl off a Mac) or Alt
   * selects the element under the pointer at any depth, and pressing again
   * digs to the one beneath it. The press also starts the drag, in the same gesture:
   * it moves the selection, or re-slots a stack member along its stack. */
  const press = (e: React.PointerEvent, hit: string) => {
    const ids = selectedIdsRef.current;
    const fs = fieldsRef.current;
    const gs = groupsRef.current;
    // Ctrl-click on a Mac is the context menu's, so there only Cmd digs.
    const deep = (IS_MAC ? e.metaKey : e.ctrlKey) || e.altKey;
    const multi = e.shiftKey;
    let target = deep ? hit : clickTarget(hit, ids, fs, gs);
    if (deep && !multi && parseGroupChildRef(hit) === null) {
      // Overlapping elements: each deep press selects the next one beneath
      // the pointer, wrapping at the bottom.
      const p = toCanvas(e);
      const under = paintOrder(fs)
        .reverse()
        .filter((sf) => !inert(sf.id))
        .filter((sf) => hitTestRect(displayRect(sf), sf.rotation, p) && paintsAt(sf.id, p));
      if (under.length > 1) {
        const cur = under.findIndex((sf) => ids.includes(sf.id));
        target = under[(cur + 1) % under.length].id;
      }
    }

    const now = Date.now();
    const prev = lastPressRef.current;
    const isDouble =
      !deep &&
      !multi &&
      prev !== null &&
      prev.id === target &&
      now - prev.at < DOUBLE_CLICK_MS &&
      ids.length === 1 &&
      ids[0] === target;
    lastPressRef.current = isDouble ? null : { id: target, at: now };
    if (isDouble) {
      // Act on the RELEASE, not the press: opening the editor mid-press
      // lets the press's own default action pull focus straight back out of
      // it, which closes it again on the very next frame. preventDefault
      // stops the press taking focus at all. The press still starts a move
      // (a quick second grab of the same element must drag it), and the
      // double-click action fires only from the gesture's tap (release
      // under the drag threshold).
      e.preventDefault();
      const inner = stepIn(target, hit, fs, gs);
      const tf = fs.find((x) => x.id === target);
      const action = () => {
        if (inner !== undefined) onSelectRef.current([inner]);
        else if (tf?.static && (tf.type === "text" || tf.type === "multiline")) {
          // Fixed text: its content lives on the canvas, edit it there.
          setEditingId(tf.id);
        } else if (tf) {
          // Member-editable elements have no builder-side content; the
          // double-clickable text is their NAME, in the inspector.
          onRequestLabelFocus(tf.id);
        }
      };
      // A stack member has no free move to start (beginMove drops it from
      // its drag set), so its action keeps the plain on-release path.
      if (placedByStack(target)) window.addEventListener("pointerup", action, { once: true });
      else beginMove(e, [target], target, false, action);
      return;
    }

    if (multi) {
      const next = ids.includes(target) ? ids.filter((x) => x !== target) : [...ids, target];
      onSelect(next);
      // Toggled OFF: a drag from a just-deselected element would move
      // everything else out from under the pointer.
      if (!next.includes(target)) return;
      beginMove(e, next, target, false);
      return;
    }
    const isSel = ids.includes(target);
    if (!isSel) onSelect([target]);
    // A stack places its members: dragging one on its own re-slots it.
    if (placedByStack(target) && (!isSel || ids.length === 1)) {
      beginChildReorder(e, target);
      return;
    }
    // Selection and drag are ONE gesture: pressing an unselected element
    // and pulling moves it immediately, first time.
    beginMove(e, isSel ? ids : [target], target, isSel && ids.length > 1);
  };

  /** Right-click on `hit`: inside the selection it keeps the selection,
   * elsewhere it selects what a click there would. */
  const contextMenuOn = (e: React.MouseEvent, hit: string) => {
    const ids = selectedIdsRef.current;
    const held = chainOf(hit, fieldsRef.current, groupsRef.current).find((c) => ids.includes(c));
    const id = held ?? clickTarget(hit, ids, fieldsRef.current, groupsRef.current);
    if (held === undefined) onSelect([id]);
    onContextMenu({ x: e.clientX, y: e.clientY }, id, toCanvas(e));
  };

  /** Does this hit paint at the canvas point? Outside the frame of a stack
   * that clips it, nothing of a field shows, so the pointer goes to what is
   * beneath it, as in Figma. */
  const paintsAt = (hit: string, p: { x: number; y: number }) => {
    const clip = layout.clipRects.get(hit);
    return (
      !clip ||
      (p.x >= clip.x && p.x <= clip.x + clip.width && p.y >= clip.y && p.y <= clip.y + clip.height)
    );
  };

  /** Where a clipped field paints nothing: the box or frame beneath the
   * pointer that does paint there, or null for the canvas. */
  const hitBeneath = (e: { clientX: number; clientY: number }, from: Element): string | null => {
    const p = toCanvasFree(e);
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (from.contains(el) || !(el instanceof HTMLElement)) continue;
      const hit = el.dataset.hit;
      if (hit !== undefined && paintsAt(hit, p)) return hit;
    }
    return null;
  };

  // --- Resize (single selection, 8 handles) --------------------------------

  const beginResize = (
    e: React.PointerEvent,
    f: TemplateField,
    dirX: -1 | 0 | 1,
    dirY: -1 | 0 | 1,
  ) => {
    const tlx0 = displayX(f);
    const tly0 = displayY(f);
    const w0 = f.width;
    const h0 = f.height;
    const rad = ((f.rotation ?? 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const unrotated = !f.rotation;
    const targets = snapTargets(new Set([f.id]));
    const c0x = tlx0 + w0 / 2;
    const c0y = tly0 + h0 / 2;
    let latest: Map<string, Partial<TemplateField>> | null = null;

    startDrag(e.nativeEvent, containerRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: RESIZE_CURSOR[`${dirX},${dirY}`],
      onMove: (dx, dy, ev) => {
        const s = scaleRef.current;
        // The pointer delta expressed along the element's own axes, so a
        // rotated box resizes along its edges, not the screen's.
        const cdx = dx / s;
        const cdy = dy / s;
        const ldx = cos * cdx + sin * cdy;
        const ldy = -sin * cdx + cos * cdy;
        // Modifiers read live from the event, so pressing or releasing them
        // mid-drag takes effect on the very next frame.
        const fromCenter = ev.altKey;
        const proportional = ev.shiftKey;
        // From-center: the pointer moves one edge, the mirror edge follows.
        const k = fromCenter ? 2 : 1;
        let w1 = dirX !== 0 ? w0 + dirX * ldx * k : w0;
        let h1 = dirY !== 0 ? h0 + dirY * ldy * k : h0;
        const guides: Guide[] = [];

        /** Where the handle-side vertical/horizontal edge currently sits. */
        const movingEdgeX = () =>
          fromCenter ? c0x + (dirX * w1) / 2 : dirX === 1 ? tlx0 + w1 : tlx0 + w0 - w1;
        const movingEdgeY = () =>
          fromCenter ? c0y + (dirY * h1) / 2 : dirY === 1 ? tly0 + h1 : tly0 + h0 - h1;
        /** Grow/shrink one axis so its moving edge lands on the snapped
         * position (a from-center edge moves at half the rate of the size). */
        const applyX = (adjust: number) => (w1 += dirX * adjust * k);
        const applyY = (adjust: number) => (h1 += dirY * adjust * k);

        const snappable = unrotated && !ev.metaKey && !ev.ctrlKey;
        const thresh = SNAP_SCREEN_PX / s;

        if (proportional) {
          // One scale factor for both axes, driven by whichever axis the
          // pointer has changed more; the other follows. Snap the driving
          // edge first so the ratio is computed from the snapped size.
          const sxr = dirX !== 0 ? w1 / w0 : null;
          const syr = dirY !== 0 ? h1 / h0 : null;
          const driveX = sxr !== null && (syr === null || Math.abs(sxr - 1) >= Math.abs(syr - 1));
          if (snappable) {
            if (driveX) {
              const hit = snapAxis(movingEdgeX(), movingEdgeX(), targets.v, thresh);
              if (hit.guide !== null) {
                applyX(hit.adjust);
                guides.push({ axis: "v", pos: hit.guide });
              }
            } else {
              const hit = snapAxis(movingEdgeY(), movingEdgeY(), targets.h, thresh);
              if (hit.guide !== null) {
                applyY(hit.adjust);
                guides.push({ axis: "h", pos: hit.guide });
              }
            }
          }
          let sc = driveX ? w1 / w0 : h1 / h0;
          sc = Math.max(sc, leastScale([w0, h0]));
          w1 = w0 * sc;
          h1 = h0 * sc;
        } else {
          if (snappable && dirX !== 0) {
            const hit = snapAxis(movingEdgeX(), movingEdgeX(), targets.v, thresh);
            if (hit.guide !== null) {
              applyX(hit.adjust);
              guides.push({ axis: "v", pos: hit.guide });
            }
          }
          if (snappable && dirY !== 0) {
            const hit = snapAxis(movingEdgeY(), movingEdgeY(), targets.h, thresh);
            if (hit.guide !== null) {
              applyY(hit.adjust);
              guides.push({ axis: "h", pos: hit.guide });
            }
          }
        }
        // The box stops at the minimum while the cursor keeps going, and —
        // because every frame recomputes from the start rect — picks back
        // up the moment the cursor returns. No jump at release.
        w1 = Math.max(leastSide(w0), w1);
        h1 = Math.max(leastSide(h0), h1);
        // What the save rounds off a line's length would move its middle, and
        // with it a line that is upright or turned, so it comes off here.
        if (isFineLine(f)) ({ width: w1, height: h1 } = savedSize(f, { width: w1, height: h1 }));

        // The fixed point is the center (alt) or the corner/edge opposite
        // the handle, held in world space; the new center falls out of it.
        // Computed fresh from the start rect every frame — nothing
        // accumulates, so nothing drifts.
        let c1x = c0x;
        let c1y = c0y;
        if (!fromCenter) {
          const ax = (-dirX * w0) / 2;
          const ay = (-dirY * h0) / 2;
          const awx = c0x + cos * ax - sin * ay;
          const awy = c0y + sin * ax + cos * ay;
          const nx = (dirX * w1) / 2;
          const ny = (dirY * h1) / 2;
          c1x = awx + cos * nx - sin * ny;
          c1y = awy + sin * nx + cos * ny;
        }
        const tlx1 = c1x - w1 / 2;
        const tly1 = c1y - h1 / 2;
        const overrides = new Map<string, Partial<TemplateField>>([
          [f.id, { ...toAnchorSpace(f, tlx1, tly1, w1, h1), width: w1, height: h1 }],
        ]);
        latest = overrides;
        setFrame({ kind: "resize", overrides, guides });
      },
      onEnd: () => {
        setFrame(null);
        // A resize changes the BOX and only the box: font size is a property
        // the admin sets, never a side effect of a drag. Fitting modes
        // (shrink / fixed) keep deriving their displayed size from the new
        // width exactly as they will render after release.
        if (!latest) return;
        // A stack child's position is computed by the stack, and a text
        // child's main-axis size hugs its content — only the authored
        // dimensions commit. (Plain-group children commit like any field.)
        if (inStack(f)) {
          const stripped = new Map<string, Partial<TemplateField>>();
          for (const [id, o] of latest) {
            const isText = f.type !== "image" && f.type !== "shape" && f.type !== "icon";
            const vertical = directGroupOf(f.fieldKey)?.direction !== "horizontal";
            const patch: Partial<TemplateField> = { width: o.width, height: o.height };
            if (isText && vertical) delete patch.height;
            if (isText && !vertical) delete patch.width;
            stripped.set(id, patch);
          }
          commitOverrides(stripped);
          return;
        }
        commitOverrides(latest);
      },
      onCancel: () => setFrame(null),
    });
  };

  // --- Rotate ---------------------------------------------------------------

  const beginRotate = (e: React.PointerEvent, f: TemplateField) => {
    const cx = displayX(f) + f.width / 2;
    const cy = displayY(f) + f.height / 2;
    const p0 = toCanvasFree(e);
    const a0 = Math.atan2(p0.y - cy, p0.x - cx);
    const r0 = f.rotation ?? 0;
    let latest: Map<string, Partial<TemplateField>> | null = null;

    startDrag(e.nativeEvent, containerRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: "grabbing",
      onMove: (_dx, _dy, ev) => {
        const p = toCanvasFree(ev);
        const a = Math.atan2(p.y - cy, p.x - cx);
        let deg = r0 + ((a - a0) * 180) / Math.PI;
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
        const overrides = new Map<string, Partial<TemplateField>>([[f.id, { rotation: deg }]]);
        latest = overrides;
        setFrame({ kind: "rotate", overrides, guides: [] });
      },
      onEnd: () => {
        setFrame(null);
        if (latest) commitOverrides(latest);
      },
      onCancel: () => setFrame(null),
    });
  };

  // --- Draw-to-create (behind an active draw tool) --------------------------

  /** Drawing a box now needs a draw tool, the way it does everywhere else:
   * with Move active a drag on empty canvas marquee-selects instead. The
   * gesture itself is unchanged — only what unlocks it. */
  const beginDraw = (e: React.PointerEvent) => {
    const drawTool = toolRef.current;
    if (drawTool === "move") return;
    onSelectRef.current([]);
    const p0 = toCanvas(e);
    let last: DrawState | null = null;

    startDrag(e.nativeEvent, containerRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: "crosshair",
      onMove: (_dx, _dy, ev) => {
        const p = toCanvas(ev);
        last = {
          startX: p0.x,
          startY: p0.y,
          x: Math.min(p0.x, p.x),
          y: Math.min(p0.y, p.y),
          w: Math.abs(p.x - p0.x),
          h: Math.abs(p.y - p0.y),
        };
        setDraw(last);
      },
      onEnd: () => {
        setDraw(null);
        if (last && last.w > 24 && last.h > 24) {
          onDrawRef.current(
            {
              x: Math.round(last.x),
              y: Math.round(last.y),
              width: Math.round(last.w),
              height: Math.round(last.h),
            },
            drawTool,
            false,
          );
        }
      },
      onCancel: () => setDraw(null),
      onTap: () => {
        // A click with a draw tool places the element at its own size — the
        // caller owns that size, so the rect here is only the point.
        setDraw(null);
        onDrawRef.current({ x: p0.x, y: p0.y, width: 0, height: 0 }, drawTool, true);
      },
    });
  };

  // --- Marquee (the Move tool on empty canvas) ------------------------------

  /** Rubber-band selection. Anything whose DISPLAY rect intersects the band
   * is selected — grouped children test where they actually paint, and a hit
   * inside a group selects the group, exactly as a click on it would. */
  const beginMarquee = (e: React.PointerEvent, additive: boolean) => {
    const p0 = toCanvasFree(e);
    const base = additive ? [...selectedIdsRef.current] : [];
    if (!additive) onSelectRef.current([]);
    let last: DrawState | null = null;

    startDrag(e.nativeEvent, viewportRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: "crosshair",
      onMove: (_dx, _dy, ev) => {
        const p = toCanvasFree(ev);
        last = {
          startX: p0.x,
          startY: p0.y,
          x: Math.min(p0.x, p.x),
          y: Math.min(p0.y, p.y),
          w: Math.abs(p.x - p0.x),
          h: Math.abs(p.y - p0.y),
        };
        setMarquee(last);
      },
      onEnd: () => {
        setMarquee(null);
        if (!last) return;
        const band = { x: last.x, y: last.y, width: last.w, height: last.h };
        const picked = new Set(base);
        for (const f of fieldsRef.current) {
          if (inert(f.id)) continue;
          if (!rectsIntersect(displayRect(f), band)) continue;
          const outer = outermostGroupOf(f.fieldKey, groupsRef.current);
          picked.add(outer ? groupChildRef(outer.id) : f.id);
        }
        onSelectRef.current([...picked]);
      },
      onCancel: () => setMarquee(null),
      onTap: () => setMarquee(null),
    });
  };

  /** A press on empty canvas: marquee under Move, draw under a draw tool. */
  const beginEmptyCanvas = (e: React.PointerEvent) => {
    if (toolRef.current === "move") beginMarquee(e, e.shiftKey);
    else beginDraw(e);
  };

  // --- Multi-selection transform (resize and rotate as one object) ----------

  /** Everything a multi-selection transform acts on, captured once at the
   * start of the gesture. Authored fields scale and rotate; a stack owns its
   * children's positions, so those children drop out and the STACK travels
   * instead — the same rule beginMove applies to a multi-selection move. */
  interface TransformSet {
    fields: Array<{
      id: string;
      field: TemplateField;
      tlx: number;
      tly: number;
      w: number;
      h: number;
      rot: number;
    }>;
    stacks: Array<{ id: string; x: number; y: number }>;
    bbox: { l: number; t: number; r: number; b: number };
  }

  const buildTransformSet = (): TransformSet | null => {
    const ids = selectedIdsRef.current;
    const allGroups = groupsRef.current;
    const fields: TransformSet["fields"] = [];
    const stacks: TransformSet["stacks"] = [];
    const seen = new Set<string>();
    const spans: Array<{ l: number; t: number; r: number; b: number }> = [];

    const addField = (f: TemplateField) => {
      if (seen.has(f.id)) return;
      seen.add(f.id);
      if (inStack(f)) return; // computed position — its stack travels instead
      const tlx = displayX(f);
      const tly = displayY(f);
      fields.push({ id: f.id, field: f, tlx, tly, w: f.width, h: f.height, rot: f.rotation ?? 0 });
      spans.push({ l: tlx, t: tly, r: tlx + f.width, b: tly + f.height });
    };

    for (const id of selectedFieldIds(ids)) {
      const f = fieldsRef.current.find((x) => x.id === id);
      if (f) addField(f);
    }
    for (const gid of selectedGroupIds(ids)) {
      const g = allGroups.find((x) => x.id === gid);
      if (!g || !actsAlone(g.id, ids)) continue;
      if (isFreeGroup(g)) {
        // A free group's frame is derived from its children, so transforming
        // the children IS transforming the group.
        for (const key of groupFieldKeys(g, allGroups)) {
          const f = fieldsRef.current.find((x) => x.fieldKey === key);
          if (f) addField(f);
        }
      } else {
        stacks.push({ id: g.id, x: g.x, y: g.y });
        const r = layoutRef.current.groupRects.get(g.id);
        if (r) spans.push({ l: r.x, t: r.y, r: r.x + r.width, b: r.y + r.height });
      }
    }
    if (fields.length + stacks.length < 2 || !spans.length) return null;
    return {
      fields,
      stacks,
      bbox: {
        l: Math.min(...spans.map((s2) => s2.l)),
        t: Math.min(...spans.map((s2) => s2.t)),
        r: Math.max(...spans.map((s2) => s2.r)),
        b: Math.max(...spans.map((s2) => s2.b)),
      },
    };
  };

  /** Turn a transform set plus a per-axis scale about an anchor into the
   * live overrides. Font size is never touched — a resize changes the box
   * and only the box, for a selection exactly as for one element. */
  const scaleOverrides = (
    set: TransformSet,
    sx: number,
    sy: number,
    ax: number,
    ay: number,
  ): {
    overrides: Map<string, Partial<TemplateField>>;
    groupFrames: Map<string, { x: number; y: number }>;
  } => {
    const overrides = new Map<string, Partial<TemplateField>>();
    for (const m of set.fields) {
      const w = Math.max(leastSide(m.w), m.w * sx);
      const h = Math.max(leastSide(m.h), m.h * sy);
      const tlx = ax + (m.tlx - ax) * sx;
      const tly = ay + (m.tly - ay) * sy;
      overrides.set(m.id, { ...toAnchorSpace(m.field, tlx, tly, w, h), width: w, height: h });
    }
    const groupFrames = new Map<string, { x: number; y: number }>();
    for (const st of set.stacks) {
      groupFrames.set(st.id, { x: ax + (st.x - ax) * sx, y: ay + (st.y - ay) * sy });
    }
    return { overrides, groupFrames };
  };

  const commitTransform = (
    overrides: Map<string, Partial<TemplateField>>,
    groupFrames: Map<string, { x: number; y: number }>,
  ) => {
    onTransformSelectionRef.current({
      fields: [...overrides].map(([id, patch]) => ({ id, ...patch })),
      groups: [...groupFrames].map(([id, patch]) => ({ id, ...patch })),
    });
  };

  /** Resize the whole selection from one of the eight bounding-box handles.
   * Every member scales proportionally inside the box; nothing about the
   * type changes, so fit-mode text simply re-derives from its new width. */
  const beginSelectionResize = (e: React.PointerEvent, dirX: -1 | 0 | 1, dirY: -1 | 0 | 1) => {
    const set = buildTransformSet();
    if (!set) return;
    const { l, t, r, b } = set.bbox;
    const w0 = r - l;
    const h0 = b - t;
    if (w0 <= 0 || h0 <= 0) return;
    // The smallest member decides how far down the whole selection can go —
    // no element may collapse below the same minimum a single resize honours.
    const leastX = leastScale([w0, ...set.fields.map((m) => m.w)]);
    const leastY = leastScale([h0, ...set.fields.map((m) => m.h)]);
    const targets = snapTargets(new Set(set.fields.map((m) => m.id)));
    let latest: {
      overrides: Map<string, Partial<TemplateField>>;
      groupFrames: Map<string, { x: number; y: number }>;
    } | null = null;

    startDrag(e.nativeEvent, containerRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: RESIZE_CURSOR[`${dirX},${dirY}`],
      onMove: (dx, dy, ev) => {
        const s = scaleRef.current;
        const fromCenter = ev.altKey;
        const k = fromCenter ? 2 : 1;
        let w1 = dirX !== 0 ? w0 + dirX * (dx / s) * k : w0;
        let h1 = dirY !== 0 ? h0 + dirY * (dy / s) * k : h0;
        const guides: Guide[] = [];

        const cx = (l + r) / 2;
        const cy = (t + b) / 2;
        const edgeX = () => (fromCenter ? cx + (dirX * w1) / 2 : dirX === 1 ? l + w1 : r - w1);
        const edgeY = () => (fromCenter ? cy + (dirY * h1) / 2 : dirY === 1 ? t + h1 : b - h1);
        const thresh = SNAP_SCREEN_PX / s;
        if (!ev.metaKey && !ev.ctrlKey) {
          if (dirX !== 0) {
            const hit = snapAxis(edgeX(), edgeX(), targets.v, thresh);
            if (hit.guide !== null) {
              w1 += dirX * hit.adjust * k;
              guides.push({ axis: "v", pos: hit.guide });
            }
          }
          if (dirY !== 0) {
            const hit = snapAxis(edgeY(), edgeY(), targets.h, thresh);
            if (hit.guide !== null) {
              h1 += dirY * hit.adjust * k;
              guides.push({ axis: "h", pos: hit.guide });
            }
          }
        }
        let sx = dirX !== 0 ? w1 / w0 : 1;
        let sy = dirY !== 0 ? h1 / h0 : 1;
        if (ev.shiftKey) {
          // One factor for both axes, driven by whichever the pointer moved
          // more — the same rule a single element's proportional resize uses.
          const f = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
          sx = dirX !== 0 || dirY !== 0 ? f : 1;
          sy = sx;
        }
        sx = Math.max(sx, leastX);
        sy = Math.max(sy, leastY);
        // The fixed point is the centre (alt) or the corner/edge opposite the
        // handle — recomputed from the START box every frame, so nothing
        // accumulates and nothing drifts.
        const ax = fromCenter ? cx : dirX === 1 ? l : r;
        const ay = fromCenter ? cy : dirY === 1 ? t : b;
        const next = scaleOverrides(set, sx, sy, ax, ay);
        latest = next;
        setFrame({
          kind: "resize",
          overrides: next.overrides,
          guides,
          groupFrames: next.groupFrames,
        });
      },
      onEnd: () => {
        setFrame(null);
        if (latest) commitTransform(latest.overrides, latest.groupFrames);
      },
      onCancel: () => setFrame(null),
    });
  };

  /** Rotate the whole selection about its centre: each member turns on its
   * own axis by the same angle AND orbits the selection centre, which is
   * what makes a group of elements read as one object. */
  const beginSelectionRotate = (e: React.PointerEvent) => {
    const set = buildTransformSet();
    if (!set) return;
    const cx = (set.bbox.l + set.bbox.r) / 2;
    const cy = (set.bbox.t + set.bbox.b) / 2;
    const p0 = toCanvasFree(e);
    const a0 = Math.atan2(p0.y - cy, p0.x - cx);
    let latest: {
      overrides: Map<string, Partial<TemplateField>>;
      groupFrames: Map<string, { x: number; y: number }>;
    } | null = null;

    startDrag(e.nativeEvent, containerRef.current!, {
      threshold: DRAG_THRESHOLD_PX,
      cursor: "grabbing",
      onMove: (_dx, _dy, ev) => {
        const p = toCanvasFree(ev);
        let deg = ((Math.atan2(p.y - cy, p.x - cx) - a0) * 180) / Math.PI;
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
        const rad = (deg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const orbit = (x: number, y: number) => ({
          x: cx + cos * (x - cx) - sin * (y - cy),
          y: cy + sin * (x - cx) + cos * (y - cy),
        });
        const overrides = new Map<string, Partial<TemplateField>>();
        for (const m of set.fields) {
          const c = orbit(m.tlx + m.w / 2, m.tly + m.h / 2);
          overrides.set(m.id, {
            ...toAnchorSpace(m.field, c.x - m.w / 2, c.y - m.h / 2, m.w, m.h),
            rotation: m.rot + deg,
          });
        }
        // A stack has no rotation of its own in the data model, so it can
        // only orbit — its anchor travels and its contents stay upright.
        const groupFrames = new Map<string, { x: number; y: number }>();
        for (const st of set.stacks) groupFrames.set(st.id, orbit(st.x, st.y));
        latest = { overrides, groupFrames };
        setFrame({ kind: "rotate", overrides, guides: [], groupFrames });
      },
      onEnd: () => {
        setFrame(null);
        if (latest) commitTransform(latest.overrides, latest.groupFrames);
      },
      onCancel: () => setFrame(null),
    });
  };

  // --- Render ---------------------------------------------------------------

  const selected = fields.filter((f) => selectedIds.includes(f.id));
  const single = selected.length === 1 ? selected[0] : null;

  /** The field as currently shown: draft state plus any live gesture frame. */
  const viewOf = (f: TemplateField): TemplateField => {
    const o = frame?.overrides.get(f.id);
    return o ? { ...f, ...o } : f;
  };

  /** The bounding box of the selection, in canvas space — exactly the set a
   * transform acts on, so the frame always bounds what will move. Recomputed
   * from the live gesture geometry, so it tracks per frame. Serves both the
   * multi-selection transform frame and the floating toolbar's anchor. */
  const selectionBox = ((): { x: number; y: number; width: number; height: number } | null => {
    if (!selectedIds.length) return null;
    const spans: Array<{ l: number; t: number; r: number; b: number }> = [];
    const seen = new Set<string>();
    const push = (f: TemplateField) => {
      if (seen.has(f.id) || inStack(f)) return;
      seen.add(f.id);
      const v = viewOf(f);
      const hasOverride = Boolean(frame?.overrides.has(f.id));
      const r = hasOverride
        ? { x: displayX(v), y: displayY(v), width: v.width, height: v.height }
        : displayRect(f);
      spans.push({ l: r.x, t: r.y, r: r.x + r.width, b: r.y + r.height });
    };
    for (const id of selectedFieldIds(selectedIds)) {
      const f = fields.find((x) => x.id === id);
      if (f) push(f);
    }
    for (const gid of selectedGroupIds(selectedIds)) {
      const g = groups.find((x) => x.id === gid);
      if (!g || !actsAlone(g.id, selectedIds)) continue;
      if (isFreeGroup(g)) {
        for (const key of groupFieldKeys(g, groups)) {
          const f = fields.find((x) => x.fieldKey === key);
          if (f) push(f);
        }
      } else {
        const r = layout.groupRects.get(g.id);
        if (!r) continue;
        const gf = frame?.groupFrames?.get(g.id);
        const dx = gf ? gf.x - g.x : 0;
        const dy = gf ? gf.y - g.y : 0;
        spans.push({ l: r.x + dx, t: r.y + dy, r: r.x + dx + r.width, b: r.y + dy + r.height });
      }
    }
    if (!spans.length) return null;
    const l = Math.min(...spans.map((v) => v.l));
    const t = Math.min(...spans.map((v) => v.t));
    const r = Math.max(...spans.map((v) => v.r));
    const b = Math.max(...spans.map((v) => v.b));
    return { x: l, y: t, width: r - l, height: b - t };
  })();

  /** The transform frame is the multi-selection case only — a single element
   * already carries its own handles. */
  const selectionFrame = selectedIds.length >= 2 ? selectionBox : null;

  /** A live gesture owns the canvas; the toolbar gets out of the way and
   * comes back when the pointer settles. */
  const gestureBusy = Boolean(frame) || panning || Boolean(draw) || Boolean(marquee);

  return (
    /* The editor fills the region it is given — the builder shell owns the
       size now, not an aspect-ratio box inside a page column. */
    <div className="relative w-full h-full">
      <div
        ref={viewportRef}
        className="sp-canvas-viewport absolute inset-0 overflow-hidden"
        style={{ cursor: spacePan ? (panning ? "grabbing" : "grab") : undefined }}
        onPointerDownCapture={(e) => {
          panPointerDown(e);
        }}
        onPointerDown={(e) => {
          // A press on the pasteboard is a press on empty canvas: marquee
          // under Move, draw under a draw tool.
          if (e.button === 0 && e.target === e.currentTarget) beginEmptyCanvas(e);
        }}
        onAuxClick={(e) => {
          // Keep the middle button from starting the browser's own autoscroll.
          if (e.button === 1) e.preventDefault();
        }}
        onContextMenu={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          onContextMenu({ x: e.clientX, y: e.clientY }, null, toCanvas(e));
        }}
        onScroll={panByScroll}
      >
        {/* Clip, not hidden: what runs off the artboard is cut at its edge, as
            the export cuts it, and a caret past that edge can't scroll the
            layers out of place. */}
        <div
          ref={containerRef}
          data-overlay-root
          className="absolute select-none touch-none overflow-clip"
          style={{
            left: 0,
            top: 0,
            width: canvasWidth * scale,
            height: canvasHeight * scale,
            // Pan rides as a transform: getBoundingClientRect already
            // reflects it, so toCanvas needs no term of its own.
            transform: `translate(${view.x}px, ${view.y}px)`,
            // The artboard against the pasteboard: surface colour plus a
            // hairline. An outline, not a border — the box is sized in exact
            // scaled pixels and must not grow by two.
            outline: "var(--stroke-hairline) solid var(--border-strong)",
            cursor: spacePan
              ? panning
                ? "grabbing"
                : "grab"
              : tool === "move"
                ? "default"
                : "crosshair",
          }}
          onDragOver={(e) => {
            if (
              e.dataTransfer.types.includes(PALETTE_MIME) ||
              e.dataTransfer.types.includes("Files")
            ) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }
          }}
          onDrop={(e) => {
            const paletteId = e.dataTransfer.getData(PALETTE_MIME);
            if (paletteId) {
              e.preventDefault();
              onDropElement(paletteId, toCanvas(e));
              return;
            }
            const files = Array.from(e.dataTransfer.files).filter((f) =>
              f.type.startsWith("image/"),
            );
            if (files.length) {
              e.preventDefault();
              onDropFiles(files, toCanvas(e));
            }
          }}
          onContextMenu={(e) => {
            const target = e.target as HTMLElement;
            if (target !== e.currentTarget && target.dataset.role !== "bg") return;
            e.preventDefault();
            onContextMenu({ x: e.clientX, y: e.clientY }, null, toCanvas(e));
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            const target = e.target as HTMLElement;
            if (target !== e.currentTarget && target.dataset.role !== "bg") return;
            beginEmptyCanvas(e);
          }}
          onAuxClick={(e) => {
            if (e.button === 1) e.preventDefault();
          }}
        >
          {/* Background at canvas scale */}
          <div
            style={{
              width: canvasWidth,
              height: canvasHeight,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              position: "absolute",
              top: 0,
              left: 0,
              background: backgroundCss ?? "#fff",
              pointerEvents: "none",
            }}
          >
            {backgroundDataUrl && (
              <img
                src={backgroundDataUrl}
                alt=""
                data-role="bg"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            )}
            {canvasInner.length > 0 && (
              <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
                {canvasInner.map((frameStyle, i) => (
                  <div key={i} style={frameStyle} />
                ))}
              </div>
            )}
          </div>

          {/* Group frames: builder-only chrome (never in preview or export).
          They sit UNDER the child boxes in DOM order, so children win clicks
          and the frame catches the gaps. */}
          {framesByDepth.map((g) => {
            const r0 = layout.groupRects.get(g.id);
            if (!r0) return null;
            const gd = frame?.groupDelta;
            const gf = frame?.groupFrames?.get(g.id);
            // A transform moves the stack's ANCHOR; the frame follows by the
            // same delta, which is what makes the selection read as one object.
            const dgx = gf ? gf.x - g.x : gd && gd.groupIds.has(g.id) ? gd.dx : 0;
            const dgy = gf ? gf.y - g.y : gd && gd.groupIds.has(g.id) ? gd.dy : 0;
            const gref = groupChildRef(g.id);
            const isSel = selectedIds.includes(gref);
            const overflow = overflowGroupIds.includes(g.id);
            return (
              <div
                key={g.id}
                data-hit={gref}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  press(e, gref);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  contextMenuOn(e, gref);
                }}
                style={{
                  position: "absolute",
                  left: (r0.x + dgx) * scale,
                  top: (r0.y + dgy) * scale,
                  width: r0.width * scale,
                  height: r0.height * scale,
                  zIndex: 1,
                  // Same rule as elements — except an overflowing frame keeps
                  // its warning outline whether or not you are looking at it.
                  border:
                    isSel || flashGroupId === g.id
                      ? "var(--stroke-hairline) solid var(--editor-selection)"
                      : overflow
                        ? "var(--stroke-hairline) dashed color-mix(in srgb, var(--feedback-error) 55%, transparent)"
                        : hoveredGroupId === g.id
                          ? "var(--stroke-hairline) dashed color-mix(in srgb, var(--editor-selection) 55%, transparent)"
                          : "var(--stroke-hairline) solid transparent",
                  background: "transparent",
                  cursor: placedByStack(gref) ? "default" : "move",
                }}
                onMouseEnter={() => setHoverHit(gref)}
                onMouseLeave={() => setHoverHit((id) => (id === gref ? null : id))}
              >
                {/* Group chip: the overflow warning always shows (it carries real
                information); the name shows only mid-drag. Plain selection
                stays chip-free — the inspector names the group. */}
                {(overflow || flashGroupId === g.id || (gd && gd.groupIds.has(g.id))) && (
                  <span
                    className="absolute -top-4 left-0 rounded whitespace-nowrap"
                    style={{
                      background: overflow ? "var(--feedback-error)" : "var(--editor-selection)",
                      color: "var(--text-inverse)",
                      fontSize: 9,
                      letterSpacing: "var(--type-caption-s-tracking)",
                      fontWeight: 500,
                      padding: "1px 4px",
                      pointerEvents: "none",
                    }}
                  >
                    {g.name}
                    {overflow ? " · outside canvas" : ""}
                  </span>
                )}
              </div>
            );
          })}

          {/* Field boxes (screen space = canvas × scale; z = canvas layer order) */}
          {fields.map((f) => {
            // Hidden is a VIEW state: the element is still in the draft, still
            // in the layout pass, still in the preview, still exported, and
            // still in the member form. It just isn't in the way right now.
            if (hiddenIds?.has(f.id)) return null;
            const locked = Boolean(lockedIds?.has(f.id));
            const v = viewOf(f);
            const grouped = isGrouped(f);
            // Display geometry: an active free gesture (move/resize/rotate) owns
            // the box; otherwise the layout pass does — grouped children render
            // at their computed, hugged rects, ungrouped at authored ones.
            const hasOverride = Boolean(frame?.overrides.has(f.id));
            const base: { x: number; y: number; width: number; height: number } = hasOverride
              ? { x: displayX(v), y: displayY(v), width: v.width, height: v.height }
              : displayRect(f);
            const gd = frame?.groupDelta;
            const rd = frame?.reorderDelta;
            const box = {
              x: base.x + (gd?.fieldIds.has(f.id) ? gd.dx : 0) + (rd?.fieldId === f.id ? rd.dx : 0),
              y: base.y + (gd?.fieldIds.has(f.id) ? gd.dy : 0) + (rd?.fieldId === f.id ? rd.dy : 0),
              width: base.width,
              height: base.height,
            };
            // The frame of a stack that clips this field moves with it in a
            // group drag. A child being re-slotted shows whole until it lands.
            const clip0 = rd?.fieldId === f.id ? undefined : layout.clipRects.get(f.id);
            const clipBox =
              clip0 && gd?.fieldIds.has(f.id)
                ? { ...clip0, x: clip0.x + gd.dx, y: clip0.y + gd.dy }
                : clip0;
            const isSelected = selectedIds.includes(f.id);
            const isEditing = editingId === f.id;
            const showHandles = isSelected && single?.id === f.id && !isEditing && !locked;
            const isText = f.type !== "image" && f.type !== "shape" && f.type !== "icon";
            const stackChild = inStack(f);
            const groupVertical = stackChild
              ? directGroupOf(f.fieldKey)?.direction !== "horizontal"
              : false;
            // The whole EDGE is the resize surface (strips below); the dots are
            // wayfinding. A mid-edge dot renders only where it has room between
            // the corners — on a short or narrow box it would crowd them — but
            // dropping a dot never costs the interaction, because its edge strip
            // stays grabbable at any size.
            //
            // Computed extents aren't draggable. Text height is computed
            // wherever it hugs content: Free fields (any context) and children
            // of a vertical stack — their vertical edges drop, corners (which
            // resize both axes) too. Children of a horizontal stack hug their
            // width instead. Shrink fields keep every handle: their box is the
            // constraint the admin draws.
            // A plated field hugs plate and all — height always, and width
            // too when single-line (a pill's box IS its text plus padding, so
            // there is nothing to drag; padding is the size control).
            const plated = isText && Boolean(f.plateColor);
            const hugsHeight =
              plated ||
              (isText &&
                (resolveFieldStyle(f, kit).textSizing !== "shrink" ||
                  (stackChild && groupVertical)));
            // A line is dragged by its ends alone. Its corners lie on one
            // another, and there a wobble of the hand, or a guide, would change
            // its thickness, which the panel sets.
            const [thinW, thinH] = [isThinSide(f, f.width), isThinSide(f, f.height)];
            const lineAcross = thinH && !thinW;
            const lineDown = thinW && !thinH;
            const allowDir = (dx: number, dy: number): boolean => {
              if ((dy !== 0 && lineAcross) || (dx !== 0 && lineDown)) return false;
              if (!isText) return true;
              if (dy !== 0 && hugsHeight) return false;
              if (dx !== 0 && plated && f.type !== "multiline") return false;
              if (dx !== 0 && stackChild && !groupVertical) return false;
              return true;
            };
            const handleDirs = RESIZE_DIRS.filter(
              ({ dx, dy }) =>
                allowDir(dx, dy) &&
                (lineAcross ||
                  lineDown ||
                  (dx !== 0 && dy !== 0) ||
                  (dy === 0
                    ? box.height * scale >= HANDLE_CROWD_PX
                    : box.width * scale >= HANDLE_CROWD_PX)),
            );
            const edgeStrips = EDGE_STRIPS.filter(({ dx, dy }) => allowDir(dx, dy));
            // Blend mode (J44), as the variation renders it.
            const blend = blendModeCss((appearanceOf ?? same)(v).blendMode);
            const selectionOutline =
              (isSelected && selectedIds.length === 1) || hoveredId === f.id || hasOverride
                ? "calc(var(--stroke-hairline) * 2) solid var(--editor-selection)"
                : isSelected
                  ? "var(--stroke-hairline) solid var(--editor-selection)"
                  : "var(--stroke-hairline) solid transparent";
            // The outline follows the element's corner radius wherever the
            // renderer honors one (images, rect shapes); see the box below.
            const outlineRadius =
              f.type === "image" || (f.type === "shape" && (f.shape ?? "rect") === "rect")
                ? cornerRadiusCss(f, scale)
                : undefined;
            // Name chip, transform handles and size pill.
            const size = savedSize(f, box);
            const chrome = (
              <>
                {/* Name chip: wayfinding while the pointer is involved — hover,
                or this element's own drag. NOT on mere selection: chips sit
                over the element above, and the inspector and field list
                already name the selection. */}
                {(hoveredId === f.id ||
                  Boolean(frame?.overrides.has(f.id)) ||
                  frame?.reorderDelta?.fieldId === f.id) && (
                  <span
                    className="absolute -top-4 left-0 rounded whitespace-nowrap"
                    style={{
                      background: "var(--editor-selection)",
                      color: "var(--text-on-color)",
                      fontSize: 9,
                      letterSpacing: "var(--type-caption-s-tracking)",
                      fontWeight: 500,
                      padding: "1px 4px",
                      pointerEvents: "none",
                    }}
                  >
                    {f.label}
                    {(() => {
                      // "Image · image" says nothing — suppress the type when it
                      // duplicates the label. "fixed" carries information except
                      // on shapes and icons, which are always design-only.
                      const segment =
                        f.type === "shape" || f.type === "icon"
                          ? null
                          : f.static
                            ? "fixed"
                            : f.label.trim().toLowerCase() === f.type
                              ? null
                              : f.type;
                      return segment ? ` · ${segment}` : "";
                    })()}
                  </span>
                )}

                {/* Transform chrome: rotate zones outside the corners, the
                eight resize handles, and the grabbable edge strips — only on
                a single selection. Children of the box, so they rotate and
                travel with it for free. */}
                {showHandles && (
                  <>
                    <RotateZones onRotate={(re) => beginRotate(re, f)} />
                    {edgeStrips.map(({ dx, dy, cursor, style }) => (
                      <div
                        key={`edge${dx},${dy}`}
                        data-resize-edge={`${dx},${dy}`}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          e.stopPropagation();
                          beginResize(e, f, dx, dy);
                        }}
                        style={{ position: "absolute", cursor, ...style }}
                      />
                    ))}
                    <ResizeHandles
                      dirs={handleDirs}
                      onResize={(re, dx, dy) => beginResize(re, f, dx, dy)}
                    />
                  </>
                )}

                {/* The size pill under a single selection (Canvas selection spec),
                the angle while rotating. Derived from the same frame state
                that renders the box, so it can never disagree with what shows. */}
                {showHandles && (
                  <span
                    className="t-caption-s absolute whitespace-nowrap"
                    data-size-pill=""
                    style={{
                      top: "100%",
                      left: "50%",
                      transform: "translateX(-50%)",
                      marginTop: "var(--space-8)",
                      background: "var(--editor-selection)",
                      color: "var(--text-on-color)",
                      borderRadius: "var(--radius-xs)",
                      padding: "var(--space-4) var(--space-6)",
                      pointerEvents: "none",
                    }}
                  >
                    {frame?.kind === "rotate"
                      ? `${Math.round(v.rotation ?? 0)}°`
                      : `${size.width} × ${size.height}`}
                  </span>
                )}
              </>
            );
            return (
              <React.Fragment key={f.id}>
                <div
                  data-hit={f.id}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    // Where a stack clips this field away, the press is for
                    // what is beneath it, or for the empty canvas.
                    if (editingId !== f.id && !paintsAt(f.id, toCanvasFree(e))) {
                      const below = hitBeneath(e, e.currentTarget);
                      e.stopPropagation();
                      if (below === null) beginEmptyCanvas(e);
                      else press(e, below);
                      return;
                    }
                    e.stopPropagation();
                    // While editing text in this box, the pointer belongs to the
                    // editor — no drags, no reselection.
                    if (editingId === f.id) return;
                    press(e, f.id);
                  }}
                  onContextMenu={(e) => {
                    if (!paintsAt(f.id, toCanvasFree(e))) {
                      const below = hitBeneath(e, e.currentTarget);
                      e.preventDefault();
                      e.stopPropagation();
                      if (below === null) {
                        onContextMenu({ x: e.clientX, y: e.clientY }, null, toCanvas(e));
                      } else contextMenuOn(e, below);
                      return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    contextMenuOn(e, f.id);
                  }}
                  onMouseEnter={() => setHoverHit(f.id)}
                  onMouseMove={
                    layout.clipRects.has(f.id)
                      ? (e) => {
                          const p = toCanvasFree(e);
                          setHoverHit(paintsAt(f.id, p) ? f.id : hitBeneath(e, e.currentTarget));
                        }
                      : undefined
                  }
                  onMouseLeave={() => setHoverHit((id) => (id === f.id ? null : id))}
                  style={{
                    position: "absolute",
                    left: box.x * scale,
                    top: box.y * scale,
                    width: box.width * scale,
                    height: box.height * scale,
                    zIndex: (f.zIndex ?? 0) + 2, // above the background AND group frames
                    transform: v.rotation ? `rotate(${v.rotation}deg)` : undefined,
                    // On the box, as SchemaRenderer does: the box is the
                    // stacking context the element paints in (J44). Read
                    // through the appearance hook, so a variation's own mode
                    // shows on its canvas.
                    mixBlendMode: blend,
                    // Outlines are for the element you are working with, not for
                    // every element at once — a canvas of dashed boxes hides the
                    // design it is supposed to show.
                    //
                    // An OUTLINE, not a border. A border is part of the box: with
                    // border-box sizing it eats 1px off each side of the padding
                    // box, and the artwork inside — sized to the FULL box and
                    // clipped to the padding box — lost 2px off its right and
                    // bottom edge. Constant 2px, so the smaller the element the
                    // larger the share: 1% of a 400px box, 6% of an 80px one,
                    // taking a visible bite out of any corner radius. An outline
                    // occupies no layout at all, and the negative offset puts it
                    // exactly where the border used to sit, so nothing moves.
                    // Hover and selection draw the same 2 outline (Canvas
                    // selection spec); a multi-selection keeps the hairline on
                    // each layer inside the group's box.
                    outline: blend ? undefined : selectionOutline,
                    outlineOffset: "calc(var(--stroke-hairline) * -1)",
                    // The outline follows the element's corner radius wherever the
                    // renderer honors one (images, rect shapes) — a square outline
                    // over a rounded element reads as "the radius didn't apply".
                    // THIS box is screen-sized, so the radius scales with it;
                    // canvas-pixel radii here would be wrong by 1/scale.
                    borderRadius: outlineRadius,
                    // Content lives INSIDE the box — no fill, the outline and
                    // handles carry selection.
                    background: "transparent",
                    // A locked element is scenery: the pointer passes straight
                    // through to whatever is behind it, which is the whole
                    // point of locking a background you keep grabbing.
                    pointerEvents: locked ? "none" : undefined,
                    cursor: isEditing ? "text" : stackChild ? "grab" : "move",
                  }}
                >
                  {/* The field's real appearance, riding inside the interaction box.
                Sized in canvas units from the LIVE view geometry and scaled
                down uniformly — during a resize the box gets real dimensions
                every frame, so text reflows as it will look, never a
                stretched glyph preview. */}
                  {isEditing ? (
                    <InlineTextEditor
                      field={{ ...v, width: box.width, height: box.height }}
                      brandKit={kit}
                      scale={scale}
                      onCommit={(text) =>
                        onChangeRef.current(
                          fieldsRef.current.map((cf) =>
                            cf.id === f.id ? { ...cf, staticValue: text || undefined } : cf,
                          ),
                        )
                      }
                      onExit={() => setEditingId(null)}
                    />
                  ) : (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        // Never clipped to its box here: each element type
                        // clips what it clips in the export, inside
                        // FieldContent, and text clips nothing. Only the frame
                        // of a stack that clips its content cuts it, as the
                        // export does.
                        clipPath: clipBox
                          ? clipPathFor(box, clipBox, v.rotation ?? 0, scale)
                          : undefined,
                        pointerEvents: "none",
                      }}
                    >
                      <div
                        data-field-content
                        style={{
                          width: box.width,
                          height: box.height,
                          transform: `scale(${scale})`,
                          transformOrigin: "top left",
                          pointerEvents: "none",
                        }}
                      >
                        {/* Field boundary: a malformed element degrades to a
                      placeholder that stays selectable, movable, and
                      deletable — the admin can fix or remove it. Any edit
                      to the field resets the boundary. */}
                        <ErrorBoundary
                          level="field"
                          context={{ fieldId: f.id, fieldType: f.type }}
                          resetKeys={[v]}
                          fallback={() => (
                            <FieldCrashFallback width={box.width} height={box.height} />
                          )}
                        >
                          <FieldContent
                            field={(appearanceOf ?? same)(
                              grouped ? { ...v, width: box.width, height: box.height } : v,
                            )}
                            value={memberValue(f, values)}
                            brandKit={kit}
                            // The layout pass runs on the DRAFT, which a live
                            // gesture deliberately does not touch — so while
                            // this element is being transformed its size must
                            // come from the live box instead, or fit-mode text
                            // would hold its old size and snap on release.
                            // FieldBoxContent falls back to the same fitText
                            // the pass uses, so live and committed agree.
                            fontSize={hasOverride ? undefined : layout.fontSizes.get(f.id)}
                            boxWidth={box.width}
                            boxHeight={box.height}
                          />
                        </ErrorBoundary>
                      </div>
                    </div>
                  )}
                  {!blend && chrome}
                </div>
                {/* A blended element's box blends everything inside it, so its
                  selection chrome moves to an unblended twin of the box with
                  the same geometry, painted just above it (J44). Only the
                  handles take the pointer there. */}
                {blend && (
                  <div
                    className="sp-blend-chrome"
                    style={{
                      position: "absolute",
                      left: box.x * scale,
                      top: box.y * scale,
                      width: box.width * scale,
                      height: box.height * scale,
                      zIndex: (f.zIndex ?? 0) + 2,
                      transform: v.rotation ? `rotate(${v.rotation}deg)` : undefined,
                      outline: selectionOutline,
                      outlineOffset: "calc(var(--stroke-hairline) * -1)",
                      borderRadius: outlineRadius,
                      pointerEvents: "none",
                    }}
                  >
                    {chrome}
                  </div>
                )}
              </React.Fragment>
            );
          })}

          {canvasNoise.length > 0 && (
            // Canvas grain over every field, as the export paints it. Never
            // hit-testable. It lies lightly over a single selection's handles
            // (they ride inside the field box); the multi-selection box is above.
            <GrainOverlay
              layers={canvasNoise}
              width={canvasWidth}
              height={canvasHeight}
              style={{
                width: canvasWidth,
                height: canvasHeight,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                zIndex: canvasNoiseZ,
              }}
            />
          )}

          {/* An empty artboard is not an error, but it should say what to do
          next. It rides in a chip of its own: the artboard behind it is the
          admin's, any colour or image at all, so the hint cannot borrow the
          app's text colours and hope. Inert, so a marquee or a draw still
          starts underneath it, and screen-sized, because it is chrome. */}
          {emptyHint && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "var(--space-24)",
                pointerEvents: "none",
                zIndex: 1,
              }}
            >
              <p
                className="t-body-m"
                style={{
                  maxWidth: 380,
                  textAlign: "center",
                  color: "var(--text-secondary)",
                  background: "var(--surface-raised)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "var(--radius-sm)",
                  padding: "var(--space-8) var(--space-12)",
                }}
              >
                {emptyHint}
              </p>
            </div>
          )}

          {/* The multi-selection's own transform box: the same eight resize
          handles and four rotate zones a single element gets, over the
          bounds of everything that will actually move. The box itself is
          inert — only its handles take the pointer — so elements inside the
          selection stay clickable. */}
          {selectionFrame && (
            <div
              style={{
                position: "absolute",
                left: selectionFrame.x * scale,
                top: selectionFrame.y * scale,
                width: selectionFrame.width * scale,
                height: selectionFrame.height * scale,
                border: "var(--stroke-hairline) solid var(--editor-selection)",
                pointerEvents: "none",
                zIndex: 9997,
              }}
            >
              <RotateZones onRotate={beginSelectionRotate} />
              <ResizeHandles
                dirs={RESIZE_DIRS.filter(
                  ({ dx, dy }) =>
                    (dx !== 0 && dy !== 0) ||
                    (dy === 0
                      ? selectionFrame.height * scale >= HANDLE_CROWD_PX
                      : selectionFrame.width * scale >= HANDLE_CROWD_PX),
                )}
                onResize={(re, dx, dy) => beginSelectionResize(re, dx, dy)}
              />
            </div>
          )}

          {/* Marquee band */}
          {marquee && (marquee.w > 2 || marquee.h > 2) && (
            <div
              style={{
                position: "absolute",
                left: marquee.x * scale,
                top: marquee.y * scale,
                width: marquee.w * scale,
                height: marquee.h * scale,
                border: "var(--stroke-hairline) solid var(--editor-selection)",
                background: "color-mix(in srgb, var(--editor-selection) 10%, transparent)",
                pointerEvents: "none",
                zIndex: 9999,
              }}
            />
          )}

          {/* Smart guides for the active snap */}
          {frame?.guides.map((g, i) =>
            g.axis === "v" ? (
              <div
                key={`g${i}`}
                style={{
                  position: "absolute",
                  left: g.pos * scale,
                  top: 0,
                  width: 1,
                  height: "100%",
                  background: "var(--editor-selection)",
                  pointerEvents: "none",
                  zIndex: 9998,
                }}
              />
            ) : (
              <div
                key={`g${i}`}
                style={{
                  position: "absolute",
                  top: g.pos * scale,
                  left: 0,
                  height: 1,
                  width: "100%",
                  background: "var(--editor-selection)",
                  pointerEvents: "none",
                  zIndex: 9998,
                }}
              />
            ),
          )}

          {/* Draw preview */}
          {draw && draw.w > 4 && (
            <div
              style={{
                position: "absolute",
                left: draw.x * scale,
                top: draw.y * scale,
                width: draw.w * scale,
                height: draw.h * scale,
                border: "var(--stroke-hairline) dashed var(--editor-selection)",
                background: "color-mix(in srgb, var(--editor-selection) 8%, transparent)",
                pointerEvents: "none",
                zIndex: 10000,
              }}
            />
          )}
        </div>

        {/* The floating selection toolbar. It lives in the VIEWPORT, not the
        artboard, so the artboard's clip can't cut it off near an edge — and
        it clears the rotate zones by more than their reach, flipping below
        the selection when there is no room above and staying inside the
        viewport horizontally. */}
        {selectionToolbar && selectionBox && !gestureBusy && (
          <div
            ref={toolbarRef}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerDownCapture={(e) => e.stopPropagation()}
            style={(() => {
              const vp = viewportRef.current;
              const vw = vp?.clientWidth ?? 0;
              const top = view.y + selectionBox.y * scale;
              const bottom = top + selectionBox.height * scale;
              const above = top - TOOLBAR_GAP_PX - toolbarHeight;
              const left = view.x + (selectionBox.x + selectionBox.width / 2) * scale;
              return {
                position: "absolute" as const,
                top: above >= TOOLBAR_EDGE_PX ? above : bottom + TOOLBAR_GAP_PX,
                left: vw ? Math.max(TOOLBAR_EDGE_PX, Math.min(vw - TOOLBAR_EDGE_PX, left)) : left,
                transform: "translateX(-50%)",
                zIndex: 10001,
              };
            })()}
          >
            {selectionToolbar}
          </div>
        )}
      </div>
    </div>
  );
}
