import { render } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColorSchemeProvider, useHeldColorScheme } from "./colorScheme";

function Holder({ theme }: { theme: "light" | "dark" | null }) {
  useHeldColorScheme(theme);
  return null;
}

const applied = () => document.documentElement.getAttribute("data-theme");

// Node's own localStorage global shadows the DOM's here, so the choice is
// kept in an in-memory one.
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (k) => items.get(k) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (k) => void items.delete(k),
    setItem: (k, v) => void items.set(k, String(v)),
  };
}
beforeEach(() => {
  const storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useHeldColorScheme", () => {
  it("holds the chrome to a theme without storing it, and lets go on unmount", () => {
    localStorage.setItem("sp-color-scheme", "light");
    const { rerender } = render(
      <ColorSchemeProvider>
        <Holder theme="dark" />
      </ColorSchemeProvider>,
    );
    expect(applied()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("sp-color-scheme")).toBe("light");

    rerender(<ColorSchemeProvider>{null}</ColorSchemeProvider>);
    expect(applied()).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("follows the person's choice while it holds nothing", () => {
    localStorage.setItem("sp-color-scheme", "dark");
    render(
      <ColorSchemeProvider>
        <Holder theme={null} />
      </ColorSchemeProvider>,
    );
    expect(applied()).toBe("dark");
  });

  it("does nothing outside a provider", () => {
    expect(() => render(<Holder theme="dark" />)).not.toThrow();
  });
});
