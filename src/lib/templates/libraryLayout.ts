/**
 * Shelves or one grid (CJ, 2026-11-25, premium polish D11). Browsing, the
 * library shows a shelf per platform set and shape. When no shelf holds
 * more cards than one row fits at the current width, every row would show
 * all of its shelf and leave the rest of the row empty, so the library
 * shows one grid in shelf order instead, with no shelf headers. Shelves
 * return once any shelf overflows its row. Search and platform results
 * keep their own result groups.
 */

/** The narrowest a library card gets before a row drops a column. Four
 * across at 1440 and three under 1280 (Template card 21:45). */
export const CARD_MIN_WIDTH = 220;

/** The most cards a row holds (Template shelf 37:1825: up to four). */
export const MAX_CARDS_PER_ROW = 4;

/** A shelf card's width where a row holds one card (a phone): wide enough
 * that the next card peeks in at the edge. */
export const SHELF_CARD_WIDTH = 302;

export type LibraryLayout = "shelves" | "grid";

/** How many cards a row shows in full in a body `width` wide, cards `gap`
 * apart, inside a `gutter` on each side (where the page bleeds to a phone's
 * edge): as many as stay `CARD_MIN_WIDTH` wide, up to four. Zero until the
 * width is known; at least one once it is. */
export function cardsPerRow(width: number, gap: number, gutter = 0): number {
  if (!(width > 0)) return 0;
  const row = width - 2 * gutter;
  const fit = Math.floor((row + gap) / (CARD_MIN_WIDTH + gap));
  return Math.min(MAX_CARDS_PER_ROW, Math.max(1, fit));
}

/** The width of each card when `perRow` share a row, so a shelf shows
 * exactly that many and the rest scroll in from the side. A one-card row
 * keeps the phone's fixed card, so the next one peeks in. */
export function cardWidth(width: number, gap: number, gutter: number, perRow: number): number {
  if (perRow <= 1) return SHELF_CARD_WIDTH;
  const row = width - 2 * gutter;
  return Math.floor((row - (perRow - 1) * gap) / perRow);
}

/** Shelves when any shelf holds more cards than one row fits, else one
 * grid. Before the width is known (`perRow` 0), and with no shelves at all
 * (loading, or nothing published), it keeps the shelves. */
export function libraryLayout(shelfSizes: readonly number[], perRow: number): LibraryLayout {
  if (perRow <= 0 || shelfSizes.length === 0) return "shelves";
  return shelfSizes.some((size) => size > perRow) ? "shelves" : "grid";
}
