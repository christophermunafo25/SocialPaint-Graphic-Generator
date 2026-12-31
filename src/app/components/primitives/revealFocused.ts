import type { FocusEvent } from "react";

/** For a row that scrolls sideways, as its onFocus. A browser leaves a
 * control that is already partly in view where it is, so the Tab key can stop
 * on one cut off at the row's edge, ring and all; this brings it in whole. A
 * pointer's press leaves the row alone, or the control would slide out from
 * under it before the click. */
export function revealFocused(e: FocusEvent<HTMLElement>): void {
  if (e.target.matches(":focus-visible")) bringIn(e.target);
}

/** The same for a card whose link is only its name and whose ring goes around
 * the whole card, as the card's onFocus: the card comes in, not just the
 * name. */
export function revealCard(e: FocusEvent<HTMLElement>): void {
  if (e.target.matches(":focus-visible")) bringIn(e.currentTarget);
}

function bringIn(el: Element): void {
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}
