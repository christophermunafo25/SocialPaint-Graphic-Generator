// The ten glyphs Solar does not have, drawn on its grid: a 24 viewBox, a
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

/** `gap-horizontal`: Solar's `paragraph-spacing` on its side, written as its
 * own paths: two upright bars 18 apart with a double arrow between them. */
export const GapHorizontalIcon = solarIcon("gap-horizontal", (strokeWidth) => (
  <path
    {...line}
    strokeWidth={strokeWidth}
    d="M21 4V20M3 4V20M8.5 9L5.5 12L8.5 15M5.5 12H18.5M15.5 9L18.5 12L15.5 15"
  />
));

/** The box of Solar's `align-vertical-spacing`, wide, between y 8 and 16. */
const WIDE_BOX =
  "M16 16H8C6.11 16 5.17 16 4.59 15.41C4 14.83 4 13.89 4 12C4 10.11 4 9.17 4.59 8.59C5.17 8 6.11 8 8 8H16C17.89 8 18.83 8 19.41 8.59C20 9.17 20 10.11 20 12C20 13.89 20 14.83 19.41 15.41C18.83 16 17.89 16 16 16Z";
/** The box of Solar's `align-horizontal-spacing`, tall, between x 8 and 16. */
const TALL_BOX =
  "M16 8V16C16 17.89 16 18.83 15.41 19.41C14.83 20 13.89 20 12 20C10.11 20 9.17 20 8.59 19.41C8 18.83 8 17.89 8 16V8C8 6.11 8 5.17 8.59 4.59C9.17 4 10.11 4 12 4C13.89 4 14.83 4 15.41 4.59C16 5.17 16 6.11 16 8Z";

/** `padding-top`: the wide box with the bar above it. */
export const PaddingTopIcon = solarIcon("padding-top", (strokeWidth) => (
  <path {...line} strokeWidth={strokeWidth} d={`M22 3H2${WIDE_BOX}`} />
));

/** `padding-bottom`: the wide box with the bar below it. */
export const PaddingBottomIcon = solarIcon("padding-bottom", (strokeWidth) => (
  <path {...line} strokeWidth={strokeWidth} d={`M22 21H2${WIDE_BOX}`} />
));

/** `padding-left`: the tall box with the bar to its left. */
export const PaddingLeftIcon = solarIcon("padding-left", (strokeWidth) => (
  <path {...line} strokeWidth={strokeWidth} d={`M3 2V22${TALL_BOX}`} />
));

/** `padding-right`: the tall box with the bar to its right. */
export const PaddingRightIcon = solarIcon("padding-right", (strokeWidth) => (
  <path {...line} strokeWidth={strokeWidth} d={`M21 2V22${TALL_BOX}`} />
));
