// The twelve glyphs drawn here, on Solar's grid. Ten are ones Solar does not
// have: a 24 viewBox, a 1.5 stroke, round caps and joins, no fill,
// currentColor, and the 2 unit margin Solar keeps around its outlines. The
// other two are the theme switch's sun and moon, which are filled, where the
// set's own are outlines. Each is a path (the sun's disc is a circle), never
// rotated primitives (docs/design-system/icons.md section 4).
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

/** `theme-light`: the theme switch's sun, a filled circle of radius 4.5 with
 * eight rays. The rays are 2.25 wide at every size, so they hold beside the
 * filled circle at 16. */
export const ThemeLightIcon = solarIcon("theme-light", () => (
  <>
    <circle cx="12" cy="12" r="4.5" fill="currentColor" />
    <path
      {...line}
      strokeWidth={2.25}
      d="M12 2.25V4.125M12 19.875V21.75M21.75 12H19.875M4.125 12H2.25M18.9 5.1L17.55 6.45M6.45 17.55L5.1 18.9M18.9 18.9L17.55 17.55M6.45 6.45L5.1 5.1"
    />
  </>
));

/** `theme-dark`: the theme switch's moon, a filled crescent. */
export const ThemeDarkIcon = solarIcon("theme-dark", () => (
  <path
    fill="currentColor"
    d="M20.4 15.15C19.85 16.5 18.97 17.69 17.84 18.62C16.72 19.54 15.38 20.18 13.95 20.46C12.52 20.75 11.05 20.68 9.65 20.26C8.26 19.83 6.99 19.07 5.96 18.04C4.93 17.01 4.17 15.74 3.74 14.35C3.32 12.95 3.25 11.48 3.54 10.05C3.82 8.62 4.46 7.28 5.38 6.16C6.31 5.03 7.5 4.15 8.85 3.6C7.87 5.21 7.45 7.1 7.67 8.98C7.89 10.85 8.74 12.59 10.07 13.93C11.41 15.26 13.15 16.11 15.03 16.33C16.9 16.55 18.79 16.13 20.4 15.15Z"
  />
));
