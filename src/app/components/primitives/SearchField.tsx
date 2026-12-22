import React, { useEffect, useRef, useState } from "react";
import { CloseIcon, SearchIcon } from "@/app/components/icons";
import { cx, type DemoStateAttr } from "./cx";
import { IconButton } from "./IconButton";

export interface SearchFieldProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  value: string;
  onChange(next: string): void;
  /** Clears the query; the field keeps focus. */
  onClear(): void;
  /** The accessible name of the collapsed button and the field. */
  label: string;
  placeholder?: string;
  /** Moves focus into the field when it opens (on by default). */
  focusOnOpen?: boolean;
  clearLabel?: string;
  /** Medium 32, in every filter bar (the default, CJ, 2026-11-25), or
   * Large 46. */
  size?: "lg" | "md";
  /** ⌘K (Ctrl+K off a Mac) opens and focuses it from anywhere on the page,
   * and the Kbd shows the shortcut while it is open, empty and unfocused
   * (8:130). One field per page takes it. */
  shortcut?: boolean;
  className?: string;
  "data-demo-state"?: DemoStateAttr;
}

/** Search field (Figma 50:62), for a filter bar. Collapsed it is a square
 * button, 32 at Medium (every filter bar's, CJ, 2026-11-25) and 46 at Large; open it is the field (440 or 280),
 * with a ghost Small clear button while it holds a query, and the ring sits
 * around the whole field. One box stays mounted in both states, so its
 * width runs open and shut (CJ, 2026-11-25): the query fades in once the
 * box has begun to grow, and the clear button pops in with the first
 * character. Escape on an empty field collapses it and hands focus back to
 * the button. The glyph is 20, as drawn. */
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function SearchField({
  open,
  onOpenChange,
  value,
  onChange,
  onClear,
  label,
  placeholder,
  focusOnOpen = true,
  clearLabel = "Clear search",
  size = "md",
  shortcut = false,
  className,
  "data-demo-state": demoState,
}: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);
  // Nothing animates on first paint: a page that loads with a query mounts
  // the field open and still. Opening it, or typing, turns the motion on.
  const [animate, setAnimate] = useState(false);
  const [focused, setFocused] = useState(false);

  const openRef = useRef(onOpenChange);
  openRef.current = onOpenChange;
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key?.toLowerCase() !== "k" || e.altKey || e.shiftKey) return;
      if (e.defaultPrevented || e.isComposing) return;
      // A dialog over the page keeps its own keys.
      const at = document.activeElement;
      if (at instanceof Element && at.closest('[role="dialog"], [role="alertdialog"]')) return;
      if (!(IS_MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey)) return;
      e.preventDefault();
      openRef.current(true);
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  useEffect(() => {
    if (open !== wasOpen.current) setAnimate(true);
    if (open && !wasOpen.current && focusOnOpen) inputRef.current?.focus();
    if (!open && wasOpen.current && document.activeElement === document.body)
      buttonRef.current?.focus();
    wasOpen.current = open;
  }, [open, focusOnOpen]);

  return (
    <div
      className={cx("ui-search", open && "ui-search--open", className)}
      data-size={size}
      data-animate={animate || undefined}
      data-demo-state={open ? undefined : demoState}
    >
      {open ? (
        <>
          <SearchIcon size={16} className="ui-icon" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            aria-label={label}
            aria-keyshortcuts={shortcut ? (IS_MAC ? "Meta+K" : "Control+K") : undefined}
            placeholder={placeholder}
            value={value}
            onChange={(e) => {
              setAnimate(true);
              onChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && value === "") {
                e.preventDefault();
                onOpenChange(false);
              }
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="ui-reset ui-search__input"
          />
          {shortcut && value === "" && !focused && (
            <kbd className="t-caption-m ui-kbd" aria-hidden>
              {IS_MAC ? "⌘K" : "Ctrl K"}
            </kbd>
          )}
          {value !== "" && (
            <IconButton
              variant="ghost"
              size="sm"
              icon={CloseIcon}
              label={clearLabel}
              className="ui-search__clear"
              onClick={() => {
                onClear();
                inputRef.current?.focus();
              }}
            />
          )}
        </>
      ) : (
        <button
          ref={buttonRef}
          type="button"
          aria-label={label}
          aria-expanded={false}
          aria-keyshortcuts={shortcut ? (IS_MAC ? "Meta+K" : "Control+K") : undefined}
          onClick={() => onOpenChange(true)}
          className="ui-reset ui-fill ui-search__trigger"
          data-size={size}
          data-demo-state={demoState}
        >
          <SearchIcon size={20} className="ui-icon" aria-hidden />
        </button>
      )}
    </div>
  );
}
