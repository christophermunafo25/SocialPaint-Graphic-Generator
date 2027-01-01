import React, { useEffect, useMemo, useRef, useState } from "react";
import { SearchIcon } from "@/app/components/icons";
import { elementToPath, iconTitle, searchIconNames, type LucideElement } from "@/lib/icons/lucide";
import { Input } from "../primitives";

/** How many matches the grid shows at once; a search narrows the rest. */
const MAX_SHOWN = 120;
const CELL = 40;
const COLUMNS = 6;

/** The Lucide catalog loads with the first picker or glyph, so the app's
 * main bundle never carries the icon list. */
const loadCatalog = () => import("@/lib/icons/catalog");

/** One Lucide icon drawn from its own elements, loaded on first sight. */
function Glyph({ name, size = 20 }: { name: string; size?: number }) {
  const [node, setNode] = useState<readonly LucideElement[] | null>(null);
  useEffect(() => {
    let live = true;
    void loadCatalog()
      .then((c) => c.loadLucideNode(name))
      .then((n) => live && setNode(n));
    return () => {
      live = false;
    };
  }, [name]);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {node?.map((el, i) => {
        const d = elementToPath(el);
        return d ? <path key={i} d={d} /> : null;
      })}
    </svg>
  );
}

export { Glyph as IconGlyph };

interface IconPickerProps {
  anchorRef: React.RefObject<HTMLElement | null>;
  /** Which side of the anchor the popover opens on: the palette sits on the
   * left rail, the inspector on the right. */
  side: "left" | "right";
  /** The icon in use, marked in the grid. */
  selected?: string;
  onPick(name: string): void;
  onClose(): void;
}

/** Lucide's icons in a searchable grid. Picking one hands back its name;
 * the caller turns it into a vector. */
export function IconPicker({ anchorRef, side, selected, onPick, onClose }: IconPickerProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [names, setNames] = useState<readonly string[]>([]);
  useEffect(() => {
    let live = true;
    void loadCatalog().then((c) => live && setNames(c.LUCIDE_NAMES));
    return () => {
      live = false;
    };
  }, []);
  const results = useMemo(() => searchIconNames(names, query), [names, query]);
  const shown = results.slice(0, MAX_SHOWN);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (
        !surfaceRef.current?.contains(e.target as Node) &&
        !anchorRef.current?.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // The builder clears its selection on Escape too; this one is ours.
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose, anchorRef]);

  // The popover sizes to its grid; it opens beside the anchor, held to the
  // viewport by the edge it opens from.
  const rect = anchorRef.current?.getBoundingClientRect();
  const maxHeight = Math.min(440, window.innerHeight - 16);
  const edge: React.CSSProperties = !rect
    ? { left: 8 }
    : side === "left"
      ? { right: Math.max(8, window.innerWidth - rect.left + 8) }
      : { left: Math.min(rect.right + 8, window.innerWidth - 8) };
  const top = rect ? Math.min(Math.max(8, rect.top), window.innerHeight - maxHeight - 8) : 8;

  return (
    <div
      ref={surfaceRef}
      role="dialog"
      aria-label="Icon picker"
      className="fixed flex flex-col"
      style={{
        ...edge,
        top,
        width: "max-content",
        maxHeight,
        zIndex: "var(--z-popover)" as unknown as number,
        background: "var(--surface-raised)",
        borderStyle: "solid",
        borderColor: "var(--border-raised)",
        borderWidth: "var(--stroke-thin) var(--stroke-hairline)",
        borderRadius: "var(--radius-card)",
        boxShadow: "var(--elevation-overlay)",
        padding: "var(--space-8)",
        gap: "var(--space-8)",
      }}
    >
      <Input
        density="compact"
        icon={SearchIcon}
        autoFocus
        className="w-full"
        placeholder="Search icons"
        aria-label="Search icons"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && shown[0]) onPick(shown[0]);
        }}
      />
      {!names.length ? null : shown.length ? (
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${COLUMNS}, ${CELL}px)`,
            gap: "var(--space-4)",
            overflowY: "auto",
            // The focus ring's room, inside the scroller that would clip it.
            margin: "calc(-1 * var(--space-4))",
            padding: "var(--space-4)",
          }}
        >
          {shown.map((name) => (
            <button
              key={name}
              type="button"
              title={iconTitle(name)}
              aria-label={iconTitle(name)}
              aria-pressed={name === selected}
              onClick={() => onPick(name)}
              className="sp-icon-cell flex items-center justify-center"
              style={{
                width: CELL,
                height: CELL,
                borderRadius: "var(--radius-sm)",
                color: "var(--text-primary)",
                background: name === selected ? "var(--state-selected)" : undefined,
              }}
            >
              <Glyph name={name} />
            </button>
          ))}
        </div>
      ) : (
        <p
          className="t-caption-m"
          style={{
            padding: "var(--space-24) 0",
            textAlign: "center",
            color: "var(--text-secondary)",
          }}
        >
          No icons match “{query.trim()}”
        </p>
      )}
    </div>
  );
}
