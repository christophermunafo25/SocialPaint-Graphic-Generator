import { useSyncExternalStore } from "react";

/** The three ranges the app lays out for (foundations.md section 12):
 * phones under 768, tablets from 768 to 1023, the desktop from 1024. The
 * stylesheets write the same two edges as `(max-width: 767.98px)` and
 * `(max-width: 1023.98px)`, so a width never falls between two rules. */
export type ViewportRange = "phone" | "tablet" | "desktop";

export const TABLET_MIN = 768;
export const DESKTOP_MIN = 1024;

/** Media queries for the ranges, and for a coarse pointer. */
export const MQ = {
  /** Under 768. */
  phone: `(max-width: ${TABLET_MIN - 0.02}px)`,
  /** Under 1024: phones and tablets, where the Phone header replaces the Sidebar. */
  narrow: `(max-width: ${DESKTOP_MIN - 0.02}px)`,
  coarse: "(pointer: coarse)",
} as const;

const matches = (query: string): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(query).matches
    : false;

/** One subscribe function per query, so useSyncExternalStore keeps its
 * subscription across renders. */
const subscribers = new Map<string, (onChange: () => void) => () => void>();
function subscribe(query: string) {
  const known = subscribers.get(query);
  if (known) return known;
  const fn = (onChange: () => void) => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return () => {};
    }
    const mq = window.matchMedia(query);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  };
  subscribers.set(query, fn);
  return fn;
}

/** Whether a media query matches, kept live. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    subscribe(query),
    () => matches(query),
    () => false,
  );
}

/** The range the window is in now. */
export function useViewportRange(): ViewportRange {
  const phone = useMediaQuery(MQ.phone);
  const narrow = useMediaQuery(MQ.narrow);
  return phone ? "phone" : narrow ? "tablet" : "desktop";
}

/** Below 1024: the phone and tablet shell (the Phone header and its menu drawer). */
export function useNarrowViewport(): boolean {
  return useMediaQuery(MQ.narrow);
}

/** Menus and Selects open as a Sheet: a coarse pointer on a phone-wide
 * window (organisms.md, Sheet). */
export function useSheetMenus(): boolean {
  const phone = useMediaQuery(MQ.phone);
  const coarse = useMediaQuery(MQ.coarse);
  return phone && coarse;
}
