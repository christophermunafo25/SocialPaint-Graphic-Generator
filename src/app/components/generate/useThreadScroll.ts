import { useCallback, useLayoutEffect, useRef } from "react";

/** How close to the bottom still counts as reading the latest turn
 * (PROMPT §8.4). */
const FOLLOW_PX = 80;

/** How far off the latest turn's head still counts as holding at it: the
 * browser keeps whole-pixel scroll positions, so a head at 71.5 is held at
 * 72, and that rounding must never read as the member scrolling on. */
const HOLD_PX = 2;

/** The element that scrolls the page round `el`: the nearest ancestor that
 * scrolls on y, or the document. */
function pageScroller(el: Element): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if (y === "auto" || y === "scroll") return p;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

/** The chat thread's scrolling (PROMPT §8.4): the thread follows new
 * content while the member is within 80px of the bottom, and leaves their
 * position alone once they have scrolled up to read. `follow()` re-arms it
 * for content the member asked for themselves (a send, a Try next chip, Try
 * again), so their own message never lands out of view.
 *
 * The page scrolls as one (CJ, 2026-12-14): the header scrolls away and the
 * composer docks at the window's foot, so the scroller is the page's own,
 * the app frame at desktop width or the document below it. `scrollRef` is
 * the thread itself; the hook finds the scroller round it.
 *
 * Following never scrolls the head of the latest turn (the byline, the
 * status sentence and the progress row) off the top: when a turn grows
 * taller than the window (three variations, or cards wrapping on a narrow
 * window), the view stops with that head just under the top, and the rest
 * of the turn is a scroll away. The line is the scroller's
 * `scroll-padding-top` (in the CSS), so
 * a turn's head and a focused control stop in the same place. Holding at
 * that line counts as following, so the turn can keep growing below it
 * without the view jumping; a member who scrolls on past it to the latest
 * lines is followed to the bottom as before.
 *
 * `follow()` is a promise about the next layout, not a flag the next scroll
 * event can take back: the thread's following settles on the new turn's
 * head once its content lands, whatever the last turn ended as and
 * wherever the view was. The browser's scroll anchoring is off on the
 * scroller (in the CSS) for the same reason: this hook owns the position.
 *
 * `preserve(el)` is for a change the member made to the layout rather
 * than to the content (the editor opening or closing, which narrows the
 * column and reflows every card): the element keeps its place on screen
 * through the reflow, whatever following would have done, so the member is
 * left looking at what they were looking at. Call it before the change
 * commits; it holds for the layout passes that change sets off and lapses
 * two frames after the last one. Following then goes by where that leaves the
 * view.
 *
 * `active` is whether the thread is on screen; the refs attach to the
 * scroller and to the column inside it, whose last child is the latest
 * turn. A thread that appears starts where following would put it.
 * Scrolling is instant, so reduced motion needs nothing more. */
export function useThreadScroll(active: boolean) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const columnRef = useRef<HTMLDivElement | null>(null);
  const following = useRef(true);
  // A follow() waiting for the layout of the content it was called for.
  const pending = useRef(false);
  // A preserve() holding an element in place: where it stood on screen
  // (its top in the window, since the scroller itself can move when the
  // layout changes), and the frame that lets it lapse.
  const anchor = useRef<{ el: Element; top: number; lapse: number } | null>(null);

  useLayoutEffect(() => {
    if (!active) return;
    const thread = scrollRef.current;
    const column = columnRef.current;
    if (!thread || !column) return;
    const scroller = pageScroller(thread);
    // The document scrolls from the window's top, and its events come to
    // the window.
    const isDocument = scroller === document.scrollingElement;
    const scrollerTop = () => (isDocument ? 0 : scroller.getBoundingClientRect().top);
    const events: EventTarget = isDocument ? window : scroller;
    // Where a turn's head stops, from the CSS: constant for the scroller's life.
    const inset = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
    /** The furthest down following goes: the bottom, or the scroll position
     * that puts the latest turn's head at the top line, whichever is
     * higher. */
    const target = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      const latest = column.lastElementChild;
      if (!latest) return max;
      const top = latest.getBoundingClientRect().top - scrollerTop() + scroller.scrollTop;
      // Whole pixels, as the browser keeps them.
      return Math.max(0, Math.round(Math.min(max, top - inset)));
    };
    /** Moves to the latest. `toHead` is for a follow(): the new turn's head,
     * wherever the view was. */
    const settle = (toHead = false) => {
      const at = target();
      // Already below the head (the member scrolled on to the latest lines
      // themselves): hold the bottom, never pull them back up.
      const below = !toHead && scroller.scrollTop > at + HOLD_PX;
      scroller.scrollTop = below ? scroller.scrollHeight : at;
    };
    /** Whether the view is at the latest: near the bottom, or holding at
     * the latest turn's head. */
    const atLatest = () => {
      const fromBottom = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
      return fromBottom <= FOLLOW_PX || Math.abs(scroller.scrollTop - target()) <= HOLD_PX;
    };
    // Scroll events come from the member and from settle alike; either way
    // the position says whether they are still at the latest. A follow()
    // waiting on its layout stands whatever the position says in the
    // meantime.
    const onScroll = () => {
      if (pending.current) return;
      following.current = atLatest();
    };
    /** Puts a preserve()d element back where it stood, and lets the anchor
     * lapse two frames after this layout unless another one needs it. */
    const hold = (held: { el: Element; top: number; lapse: number }) => {
      if (held.el.isConnected) {
        scroller.scrollTop += held.el.getBoundingClientRect().top - held.top;
      }
      following.current = atLatest();
      cancelAnimationFrame(held.lapse);
      held.lapse = requestAnimationFrame(() => {
        held.lapse = requestAnimationFrame(() => {
          if (anchor.current === held) anchor.current = null;
        });
      });
    };
    // The column grows as drafts land and captions fill in, and the
    // scroller shrinks when the dock grows or the window does: either way,
    // hold the latest if the member was there. The first layout after a
    // follow() lands the member's own content, so it settles on the new
    // turn's head.
    // A preserve() outranks both: the member changed the layout, not the
    // content, and stays where they were.
    const ro = new ResizeObserver(() => {
      const held = anchor.current;
      if (held) {
        pending.current = false;
        hold(held);
        return;
      }
      const followed = pending.current;
      pending.current = false;
      if (followed) following.current = true;
      if (following.current) settle(followed);
    });
    ro.observe(column);
    ro.observe(isDocument ? thread : scroller);
    events.addEventListener("scroll", onScroll, { passive: true });
    following.current = true;
    settle();
    return () => {
      ro.disconnect();
      events.removeEventListener("scroll", onScroll);
      if (anchor.current) cancelAnimationFrame(anchor.current.lapse);
      anchor.current = null;
    };
  }, [active]);

  const follow = useCallback(() => {
    following.current = true;
    pending.current = true;
  }, []);

  const preserve = useCallback((el: Element | null | undefined) => {
    const scroller = scrollRef.current;
    if (!scroller || !el || !scroller.contains(el)) return;
    if (anchor.current) cancelAnimationFrame(anchor.current.lapse);
    // No layout may follow (nothing changed size), so the anchor lapses on
    // its own as well.
    const held = { el, top: el.getBoundingClientRect().top, lapse: 0 };
    held.lapse = requestAnimationFrame(() => {
      held.lapse = requestAnimationFrame(() => {
        if (anchor.current === held) anchor.current = null;
      });
    });
    anchor.current = held;
  }, []);

  return { scrollRef, columnRef, follow, preserve };
}
