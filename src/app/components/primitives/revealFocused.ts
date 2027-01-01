import type { FocusEvent } from "react";
import { movedByKey } from "./inputModality";

/** For a row that scrolls sideways, as its onFocus. A browser leaves a
 * control that is already partly in view where it is, so the Tab key can stop
 * on one cut off at the row's edge, ring and all; this brings it in whole. */
export function revealFocused(e: FocusEvent<HTMLElement>): void {
  if (reached(e)) bringIn(e.target);
}

/** The same for a card or a row whose link is only its name and whose ring
 * goes around the whole of it, as its onFocus: all of it comes in, not just
 * the name. */
export function revealCard(e: FocusEvent<HTMLElement>): void {
  if (reached(e)) bringIn(e.currentTarget);
}

/** Whether a key moved the focus to something inside. A pointer's press never
 * counts: what it is on would slide out from under it before it lets go, and
 * the click would land on something else. Nor does the focus a menu hands
 * back as it closes, which would move the page for no reason. And React also
 * gives a card the focus of the menu it opened, which is drawn outside it. */
function reached(e: FocusEvent<HTMLElement>): boolean {
  return movedByKey() && e.currentTarget.contains(e.target);
}

function bringIn(el: Element): void {
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}
