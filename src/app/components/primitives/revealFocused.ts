import type { FocusEvent } from "react";
import { inputModality } from "./inputModality";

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

/** Whether the keyboard moved the focus to something inside. A pointer's press
 * never counts: what it is on would slide out from under it before it lets
 * go, and the click would land on something else. `:focus-visible` can't tell
 * on its own, as inputModality.ts says, and React also hands a card the focus
 * of the menu it opened, which is drawn outside it. */
function reached(e: FocusEvent<HTMLElement>): boolean {
  return (
    e.currentTarget.contains(e.target) &&
    inputModality() !== "pointer" &&
    e.target.matches(":focus-visible")
  );
}

function bringIn(el: Element): void {
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}
