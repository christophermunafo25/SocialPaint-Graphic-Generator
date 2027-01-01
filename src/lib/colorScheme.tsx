import React, { createContext, useCallback, useContext, useLayoutEffect, useState } from "react";

/** Platform chrome color scheme. "system" follows the OS preference live.
 * Template graphics are unaffected — the render canvas is a fixed surface. */
export type ColorScheme = "light" | "dark" | "system";

const STORAGE_KEY = "sp-color-scheme";

const readStored = (): ColorScheme => {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "light" || v === "dark" || v === "system" ? v : "system";
  } catch {
    return "system";
  }
};

const systemPrefersDark = () =>
  window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

interface ColorSchemeState {
  /** The user's choice (may be "system"). */
  scheme: ColorScheme;
  /** What is actually applied right now. */
  resolved: "light" | "dark";
  setScheme(scheme: ColorScheme): void;
}

interface ColorSchemeContext extends ColorSchemeState {
  /** Holds the chrome to one theme, or lets go with null. Never stored. */
  hold(theme: "light" | "dark" | null): void;
}

const Ctx = createContext<ColorSchemeContext | null>(null);

export function ColorSchemeProvider({ children }: { children: React.ReactNode }) {
  const [scheme, setSchemeState] = useState<ColorScheme>(readStored);
  const [held, setHeld] = useState<"light" | "dark" | null>(null);
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    readStored() === "dark" || (readStored() === "system" && systemPrefersDark())
      ? "dark"
      : "light",
  );

  // Apply the class and track the OS preference while in "system". A layout
  // effect, so a held theme lands in the same frame as the page that holds it.
  useLayoutEffect(() => {
    const apply = () => {
      const dark = held
        ? held === "dark"
        : scheme === "dark" || (scheme === "system" && systemPrefersDark());
      const root = document.documentElement;
      // data-theme is what the design system scopes its tokens to; the .dark
      // class stays because Tailwind's dark: variant and theme.css key off it.
      root.setAttribute("data-theme", dark ? "dark" : "light");
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
      setResolved(dark ? "dark" : "light");
    };
    apply();
    if (held || scheme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [scheme, held]);

  const setScheme = useCallback((next: ColorScheme) => {
    setSchemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private-mode storage failures just lose persistence, not the toggle.
    }
  }, []);

  return (
    <Ctx.Provider value={{ scheme, resolved, setScheme, hold: setHeld }}>{children}</Ctx.Provider>
  );
}

export function useColorScheme(): ColorSchemeState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useColorScheme must be used inside ColorSchemeProvider");
  return ctx;
}

/** The same outside a provider, where it is null: the top bar's switch
 * draws nothing on a page rendered alone. */
export const useOptionalColorScheme = (): ColorSchemeState | null => useContext(Ctx);

/** Holds the chrome to `theme` while the caller is mounted, without storing
 * it: the person's own choice is untouched, and comes back when the caller
 * unmounts or passes null. The public link page holds the theme its page
 * color needs, so the words on it always read. Outside a provider it does
 * nothing. */
export function useHeldColorScheme(theme: "light" | "dark" | null): void {
  const hold = useContext(Ctx)?.hold;
  useLayoutEffect(() => {
    if (!hold) return;
    hold(theme);
    return () => hold(null);
  }, [hold, theme]);
}
