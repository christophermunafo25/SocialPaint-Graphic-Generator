import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const LS_COLLAPSED = "sp-sidebar-collapsed";

interface ChromeState {
  /** How the sidebar renders right now: the admin's preference, unless a
   * full-viewport surface is overriding it. */
  sidebarCollapsed: boolean;
  /** Collapse or Expand was pressed. While an override is active this moves
   * the override (the admin's stored preference is never rewritten by a
   * surface that only borrowed the sidebar for a while). */
  setSidebarCollapsed(next: boolean): void;
  /** Borrow the sidebar for the duration of a full-viewport surface. `true`
   * on mount collapses it; `false` on unmount hands it back to the
   * preference, whatever the admin did with it in between. */
  overrideSidebarCollapsed(on: boolean): void;
  /** True from the first press of Collapse or Expand: from then on the
   * sidebar runs open and shut on its width, for the editor borrowing it
   * too. Until then it changes at once, so a page that loads with it closed
   * never shows it closing. */
  sidebarAnimates: boolean;
  /** Collapse sits in the sidebar and Expand in the top bar, so each press
   * takes its own button away. The press leaves word here, and the button
   * that arrives takes the focus (useSidebarToggleFocus). */
  toggleFocus: React.MutableRefObject<boolean>;
}

const ChromeContext = createContext<ChromeState | null>(null);

/** App-chrome state that more than one region needs to agree on. Today that
 * is exactly one thing: whether the sidebar is closed to its icons. It lives
 * here rather than inside Sidebar because Expand sits in the top bar, and
 * because the Template Builder takes the whole viewport and wants the
 * sidebar out of the way for as long as it is open, without spending the
 * admin's stored preference. */
export function ChromeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPref] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LS_COLLAPSED) === "1";
    } catch {
      return false;
    }
  });
  /** null = nobody is borrowing the sidebar. */
  const [override, setOverride] = useState<boolean | null>(null);
  const [animates, setAnimates] = useState(false);
  const toggleFocus = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(LS_COLLAPSED, pref ? "1" : "0");
    } catch {
      // persistence is best-effort
    }
  }, [pref]);

  const setSidebarCollapsed = useCallback(
    (next: boolean) => {
      toggleFocus.current = true;
      setAnimates(true);
      // Inside a borrowed period the admin's toggle moves the override, so
      // expanding the sidebar in the builder does not rewrite what every
      // other screen restores to.
      if (override !== null) setOverride(next);
      else setPref(next);
    },
    [override],
  );

  const overrideSidebarCollapsed = useCallback((on: boolean) => {
    setOverride(on ? true : null);
  }, []);

  // The button that arrives has taken the focus by now, in its own layout
  // effect. A screen with no such button leaves the word unread; drop it, so
  // one that arrives later for another reason takes nothing.
  const collapsed = override ?? pref;
  useEffect(() => {
    toggleFocus.current = false;
  }, [collapsed]);

  const value = useMemo<ChromeState>(
    () => ({
      sidebarCollapsed: collapsed,
      setSidebarCollapsed,
      overrideSidebarCollapsed,
      sidebarAnimates: animates,
      toggleFocus,
    }),
    [collapsed, setSidebarCollapsed, overrideSidebarCollapsed, animates],
  );
  return <ChromeContext.Provider value={value}>{children}</ChromeContext.Provider>;
}

export function useChrome(): ChromeState {
  const ctx = useContext(ChromeContext);
  if (!ctx) throw new Error("useChrome must be used inside ChromeProvider");
  return ctx;
}

/** The same outside the shell, where it is null: a page drawn alone (a
 * test, the public page) has no sidebar to open. */
export const useOptionalChrome = (): ChromeState | null => useContext(ChromeContext);

/** Focus follows the control: Collapse or Expand takes the focus when it
 * arrives because the other was pressed, and only then. A page that loads,
 * or a surface that borrows the sidebar, moves nothing. */
export function useSidebarToggleFocus(
  ref: React.RefObject<HTMLElement | null>,
  toggleFocus: React.MutableRefObject<boolean>,
): void {
  useLayoutEffect(() => {
    if (!toggleFocus.current) return;
    toggleFocus.current = false;
    ref.current?.focus({ preventScroll: true });
  }, [ref, toggleFocus]);
}

/** Take the document out of the scroll business for as long as the calling
 * surface is mounted, below 1024 (at desktop width the app frame already
 * holds every page to the window). Scoped to an attribute on `html` so
 * every other route keeps the normal document scroll — see the
 * `[data-sp-fullscreen]` rules in socialpaint.css. Reference-counted, so a
 * remount mid-transition can't leave the flag stuck on or clear it early. */
let fullViewportCount = 0;

export function useFullViewport(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    fullViewportCount += 1;
    document.documentElement.setAttribute("data-sp-fullscreen", "");
    return () => {
      fullViewportCount -= 1;
      if (fullViewportCount <= 0) {
        fullViewportCount = 0;
        document.documentElement.removeAttribute("data-sp-fullscreen");
      }
    };
  }, [active]);
}
