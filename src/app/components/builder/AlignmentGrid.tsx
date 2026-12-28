import React, { useRef } from "react";
import {
  AlignBottomIcon,
  AlignCenterIcon,
  AlignLeftIcon,
  AlignMiddleIcon,
  AlignRightIcon,
  AlignTopIcon,
  type IconComponent,
} from "@/app/components/icons";
import type { GroupAxisPoint } from "@/lib/types";

const POINTS: readonly GroupAxisPoint[] = ["start", "center", "end"];
const ROW_NAME: Record<GroupAxisPoint, string> = { start: "Top", center: "Center", end: "Bottom" };
const COL_NAME: Record<GroupAxisPoint, string> = { start: "left", center: "center", end: "right" };

/** A cell's name, its tooltip and accessible name: "Top left" to "Bottom
 * right", and "Center" in the middle. */
export const alignmentCellName = (row: GroupAxisPoint, col: GroupAxisPoint): string =>
  row === "center" && col === "center" ? "Center" : `${ROW_NAME[row]} ${COL_NAME[col]}`;

/** What a cell shows when it is chosen or hovered: how the children line up
 * across the stack. A vertical stack's children line up left to right, a
 * horizontal one's top to bottom. */
const GLYPH: Record<"vertical" | "horizontal", Record<GroupAxisPoint, IconComponent>> = {
  vertical: { start: AlignLeftIcon, center: AlignCenterIcon, end: AlignRightIcon },
  horizontal: { start: AlignTopIcon, center: AlignMiddleIcon, end: AlignBottomIcon },
};

/** Alignment grid (Auto layout panel): the 3 by 3 cells of Figma's auto
 * layout alignment, as one radio group. A cell is a point of the frame: the
 * one that holds still as the content grows, and the way the children line
 * up inside. The chosen cell rides the segment thumb with its stack's glyph;
 * the rest show a dot until hovered. The arrows move and choose, as a radio
 * group's do, and stop at the edges. */
export function AlignmentGrid({
  row,
  col,
  direction,
  disabled = false,
  onSelect,
}: {
  row: GroupAxisPoint;
  col: GroupAxisPoint;
  /** The stack's direction, for the glyph its cells show. */
  direction: "vertical" | "horizontal";
  disabled?: boolean;
  onSelect(row: GroupAxisPoint, col: GroupAxisPoint): void;
}) {
  const cells = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (e: React.KeyboardEvent, r: number, c: number) => {
    const step: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const move = step[e.key];
    if (!move) return;
    e.preventDefault();
    // The builder's own arrow keys nudge the selection on the canvas.
    e.stopPropagation();
    const nr = Math.min(2, Math.max(0, r + move[0]));
    const nc = Math.min(2, Math.max(0, c + move[1]));
    if (nr === r && nc === c) return;
    onSelect(POINTS[nr], POINTS[nc]);
    cells.current[nr * 3 + nc]?.focus();
  };

  return (
    <div className="sp-align-grid" role="radiogroup" aria-label="Alignment">
      {POINTS.map((r, ri) =>
        POINTS.map((c, ci) => {
          const on = r === row && c === col;
          const name = alignmentCellName(r, c);
          const Glyph = GLYPH[direction][direction === "vertical" ? c : r];
          return (
            <button
              key={name}
              ref={(el) => {
                cells.current[ri * 3 + ci] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={name}
              title={name}
              tabIndex={on ? 0 : -1}
              disabled={disabled}
              data-selected={on || undefined}
              className="ui-reset ui-ring sp-align-grid__cell"
              onClick={() => {
                if (!on) onSelect(r, c);
              }}
              onKeyDown={(e) => onKeyDown(e, ri, ci)}
            >
              <Glyph size={16} className="ui-icon sp-align-grid__glyph" aria-hidden />
              <span className="sp-align-grid__dot" aria-hidden />
            </button>
          );
        }),
      )}
    </div>
  );
}
