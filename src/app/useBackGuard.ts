import { useEffect, useMemo, useRef } from "react";
import { useRouter, type Route } from "./router";

export interface BackGuard {
  /** Leave on purpose, and nothing asks again. While the guard's own entry
   * stands it gives way to where this goes, so Back from there passes this
   * page once. Once the page has left, it does nothing. */
  leave(to: Route): void;
  /** Finish a Back that stopped to ask: past the guard's entry and every
   * entry of this page's address before it, where that Back was going. With
   * nothing else before it in the tab (the page opened there), it leaves
   * for `fallback` instead. Once the page has left, it does nothing. */
  finishBack(fallback: Route): void;
  /** True once the page has left on purpose. */
  readonly left: boolean;
}

/** Back asks while a page holds something it would lose. The router can't
 * refuse a step back, so while `holding` the page stands on a second
 * history entry of its own address: Back lands on the same page, which puts
 * the entry back and calls `onBack` to ask. Once nothing is left to lose,
 * the extra entry goes, so the next Back leaves at once. */
export function useBackGuard(holding: boolean, onBack: () => void): BackGuard {
  const { navigate } = useRouter();
  /** The address the guard's entry holds, while the page stands on one. */
  const guard = useRef<string | null>(null);
  const left = useRef(false);
  const holdingRef = useRef(holding);
  holdingRef.current = holding;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (left.current) return;
    if (holding && guard.current === null) {
      guard.current = window.location.href;
      window.history.pushState(window.history.state, "", guard.current);
    } else if (!holding && guard.current !== null) {
      guard.current = null;
      window.history.back();
    }
  }, [holding]);

  useEffect(() => {
    const onPop = () => {
      const was = guard.current;
      if (was === null || left.current) return;
      guard.current = null;
      // Only a step back onto this page's own entry asks. A jump past it
      // through the browser's history list has already left the page.
      if (window.location.href !== was || !holdingRef.current) return;
      guard.current = was;
      window.history.pushState(window.history.state, "", was);
      onBackRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return useMemo<BackGuard>(
    () => ({
      leave(to) {
        if (left.current) return;
        left.current = true;
        const standing = guard.current !== null;
        guard.current = null;
        navigate(to, { replace: standing });
      },
      finishBack(fallback) {
        if (left.current) return;
        left.current = true;
        const standing = guard.current !== null;
        guard.current = null;
        // Putting the guard's entry back dropped any forward ones, so it is
        // the tab's last entry, and the length says where it stands.
        let at = window.history.length - 1;
        if (!standing || at < 2) {
          navigate(fallback, { replace: standing });
          return;
        }
        // Back past the guard's entry and the page's own. An earlier visit
        // can have left more of the page's address before them (a reload, or
        // the sidebar, while it held), and those are passed too: landing on
        // one would only show the page again.
        const page = window.location.href;
        const onLand = () => {
          if (window.location.href !== page) {
            window.removeEventListener("popstate", onLand);
          } else if (at > 0) {
            at -= 1;
            window.history.back();
          } else {
            window.removeEventListener("popstate", onLand);
            navigate(fallback, { replace: true });
          }
        };
        window.addEventListener("popstate", onLand);
        at -= 2;
        window.history.go(-2);
      },
      get left() {
        return left.current;
      },
    }),
    [navigate],
  );
}
