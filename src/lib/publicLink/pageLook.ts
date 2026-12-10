/** How a public link's page looks: the colors an admin set on the link,
 * turned into the theme and the custom properties the page renders with.
 *
 * Every color here is one an admin chose, so nothing promises it suits the
 * page's words. Whenever a page color is set, the page's theme follows it
 * instead of the visitor's preference: dark words on a light color, light
 * words on a dark one, whichever reads better by WCAG contrast. The words
 * set straight on the color take that exact ink (--_public-ink), not the
 * theme's text/primary, which sits a step off black and white and on a
 * mid-tone color can fall under AA where the ink itself does not. The
 * button's label is chosen the same way against the button's own color
 * and written as that exact ink too. Hover and pressed move the fill
 * toward the label, as the house recipe does (gray 900, 800, 700 in Light;
 * 50, 200, 300 in Dark), so a pale button darkens and a deep one lightens,
 * unless that would take the label under AA; then both move away from it.
 * Every pair this file writes reads at 4.5:1 or better.
 *
 * It is all worked out here because the build strips color-mix() over
 * custom properties. */

export type Rgb = readonly [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** How far hover and pressed move a button's fill. */
const HOVER_STEP = 0.08;
const PRESSED_STEP = 0.16;

/** Secondary words on an admin's page color give up at most this much of
 * their ink to the ground, and never so much that they read below AA. */
const MUTED_MAX = 0.4;
const AA = 4.5;

/** The hairline over the attribution, as a wash of the page's ink. */
const HAIRLINE_ALPHA = 0.1;

/** The logo mark's Slime (logo/mark). On a ground of its own green family
 * (Slime, Lime, Mint) the mark melts into the page, so it takes the page's
 * ink instead (D8, foundations.md section 9). */
const SLIME: Rgb = [0x2b, 0xff, 0xa3];
/** Slime's family: a hue within this many degrees of Slime's, saturated
 * enough to read as green rather than gray. */
const GREEN_FAMILY_HUE = 25;
const GREEN_FAMILY_SATURATION = 0.5;
/** And close enough to Slime that the mark no longer stands off it: under
 * the 3:1 a graphic needs (WCAG 1.4.11). */
const MARK_CONTRAST = 3;

/** A stored color, which the server keeps as #RRGGBB, as channels. */
export function parseHex(value: string | null | undefined): Rgb | null {
  if (!value) return null;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** A computed color, as getComputedStyle writes it (rgb() or rgba()), as
 * #RRGGBB: Customize page opens a color's editor on the color the page
 * shows. Null for anything else, and for a fully transparent color. */
export function cssColorToHex(css: string | null | undefined): string | null {
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/i.exec(
    css?.trim() ?? "",
  );
  if (!m) return null;
  if (m[4] !== undefined && Number(m[4]) === 0) return null;
  const channel = (c: string): number => Math.min(255, Number(c));
  return toHex([channel(m[1]), channel(m[2]), channel(m[3])]);
}

function linear(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance. */
export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White ink or black, whichever reads better on the ground. The better
 * of the two always reads at 4.58:1 or more, so it always meets AA. */
function inkOn(ground: Rgb): Rgb {
  return contrast(WHITE, ground) > contrast(BLACK, ground) ? WHITE : BLACK;
}

const otherInk = (ink: Rgb): Rgb => (ink === WHITE ? BLACK : WHITE);

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  const at = (i: number) => Math.round(from[i] + (to[i] - from[i]) * amount);
  return [at(0), at(1), at(2)];
}

/** Secondary words on the page color: the ink eased toward the ground as
 * far as it can go while it still reads at AA, or the ink itself when the
 * ground leaves no room. */
function mutedInk(ink: Rgb, ground: Rgb): Rgb {
  for (let amount = MUTED_MAX; amount > 0; amount -= 0.05) {
    const eased = mix(ink, ground, amount);
    if (contrast(eased, ground) >= AA) return eased;
  }
  return ink;
}

/** Hue in degrees and HSL saturation, 0 to 1. */
function hueAndSaturation([r, g, b]: Rgb): { hue: number; saturation: number } {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  if (d === 0) return { hue: 0, saturation: 0 };
  const l = (max + min) / 2;
  const saturation = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { hue: (h * 60 + 360) % 360, saturation };
}

/** True when the Slime mark would melt into the ground: a Slime, Lime or
 * Mint page, or any green of that family close enough to Slime. */
export function markMeltsInto(ground: Rgb): boolean {
  const { hue, saturation } = hueAndSaturation(ground);
  const slimeHue = hueAndSaturation(SLIME).hue;
  const off = Math.min(Math.abs(hue - slimeHue), 360 - Math.abs(hue - slimeHue));
  return (
    off <= GREEN_FAMILY_HUE &&
    saturation >= GREEN_FAMILY_SATURATION &&
    contrast(ground, SLIME) < MARK_CONTRAST
  );
}

export interface PageColors {
  pageColor?: string | null;
  stageColor?: string | null;
  buttonColor?: string | null;
}

export interface PageLook {
  /** The theme the page takes from its page color, or null to keep the
   * visitor's own. */
  theme: "light" | "dark" | null;
  /** Custom properties for the page's root element. */
  style: Record<string, string>;
}

/** The page's theme and custom properties for the colors a link sets. */
export function pageLook(colors: PageColors | null | undefined): PageLook {
  const style: Record<string, string> = {};
  let theme: PageLook["theme"] = null;

  const ground = parseHex(colors?.pageColor);
  if (ground) {
    const ink = inkOn(ground);
    theme = ink === WHITE ? "dark" : "light";
    style["--_public-page"] = toHex(ground);
    style["--_public-ink"] = toHex(ink);
    style["--_public-muted"] = toHex(mutedInk(ink, ground));
    style["--_public-hairline"] = `rgba(${ink.join(", ")}, ${HAIRLINE_ALPHA})`;
    if (markMeltsInto(ground)) style["--logo-mark"] = "var(--logo-ink)";
  }

  const stage = parseHex(colors?.stageColor);
  if (stage) style["--_public-stage"] = toHex(stage);

  const button = parseHex(colors?.buttonColor);
  if (button) {
    const label = inkOn(button);
    // Both states go the same way. Moving away from the label only ever
    // raises its contrast, so that way always reads.
    const towardReads = [HOVER_STEP, PRESSED_STEP].every(
      (step) => contrast(mix(button, label, step), label) >= AA,
    );
    const target = towardReads ? label : otherInk(label);
    style["--action-primary"] = toHex(button);
    style["--action-primary-hover"] = toHex(mix(button, target, HOVER_STEP));
    style["--action-primary-pressed"] = toHex(mix(button, target, PRESSED_STEP));
    style["--action-on-primary"] = toHex(label);
  }

  return { theme, style };
}
