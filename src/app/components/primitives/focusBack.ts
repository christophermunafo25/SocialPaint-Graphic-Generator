/** Hands focus back as a Sheet, a Modal or the chat's Add menu closes. The
 * control it opened from is where it was pressed, so the page holds still even
 * if the window's edge cuts that control. One outside the window (New template,
 * after a delete far down the list) still scrolls into view. */
export function focusBack(target: HTMLElement | null): void {
  if (!target) return;
  const { top, bottom } = target.getBoundingClientRect();
  target.focus({ preventScroll: bottom > 0 && top < window.innerHeight });
}
