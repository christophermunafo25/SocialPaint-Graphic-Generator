// The five glyphs Solar does not have, drawn on its grid: a 24 viewBox, a
// 1.5 stroke, round caps and joins, no fill, currentColor, and the 2 unit
// margin Solar keeps around its outlines. Each is a path, never rotated
// primitives (docs/design-system/icons.md section 4).
import { solarIcon } from "./solarIcon";

const line = {
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** `triangle`: an equilateral triangle with rounded corners, base on y 19.5. */
export const TriangleIcon = solarIcon("triangle", (strokeWidth) => (
  <path
    {...line}
    strokeWidth={strokeWidth}
    d="M10.7 5.3Q12 3.05 13.3 5.3L20.2 17.25Q21.5 19.5 18.9 19.5H5.1Q2.5 19.5 3.8 17.25Z"
  />
));

/** `case-upper`: a capital A and B as strokes, cap height 10. */
export const CaseUpperIcon = solarIcon("case-upper", (strokeWidth) => (
  <path
    {...line}
    strokeWidth={strokeWidth}
    d="M2.5 17L6.5 7l4 10M4 13.25h5M13.5 7h4a2.25 2.25 0 0 1 0 4.5h-4zm0 4.5h4.5a2.75 2.75 0 0 1 0 5.5h-4.5z"
  />
));

/** `corner-radius`: a quarter arc of radius 8 from the top edge to the left edge. */
export const CornerRadiusIcon = solarIcon("corner-radius", (strokeWidth) => (
  <path {...line} strokeWidth={strokeWidth} d="M4 20v-8a8 8 0 0 1 8-8h8" />
));

const SQUARE_A =
  "M7.5 6h4A1.5 1.5 0 0 1 13 7.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 6 11.5v-4A1.5 1.5 0 0 1 7.5 6z";
const SQUARE_B =
  "M12.5 11h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z";

/** `group`: two overlapping rounded squares inside a dashed rounded frame. */
export const GroupIcon = solarIcon("group", (strokeWidth) => (
  <>
    <path
      {...line}
      strokeWidth={strokeWidth}
      strokeDasharray="2 3"
      d="M5.75 2.75h12.5a3 3 0 0 1 3 3v12.5a3 3 0 0 1-3 3H5.75a3 3 0 0 1-3-3V5.75a3 3 0 0 1 3-3z"
    />
    <path {...line} strokeWidth={strokeWidth} d={SQUARE_A} />
    <path {...line} strokeWidth={strokeWidth} d={SQUARE_B} />
  </>
));

/** `ungroup`: the same two squares without the frame, pulled apart by 2. */
export const UngroupIcon = solarIcon("ungroup", (strokeWidth) => (
  <>
    <path {...line} strokeWidth={strokeWidth} d={SQUARE_A} transform="translate(-1 -1)" />
    <path {...line} strokeWidth={strokeWidth} d={SQUARE_B} transform="translate(1 1)" />
  </>
));
