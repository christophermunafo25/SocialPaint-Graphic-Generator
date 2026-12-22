import React from "react";
import { PlusIcon } from "@/app/components/icons";
import { useFileDrop } from "@/lib/useFileDrop";

interface AddSlotProps {
  /** Rendered after a plus: "Add color", "Add logo" and so on. */
  label: string;
  /** Optional detail line, e.g. "SVG or PNG". */
  detail?: string;
  /** Without `onFiles`: a plain button. */
  onClick?(): void;
  /** With `onFiles`: the slot opens a file picker on click and accepts a
   * drag-and-drop — drag is never required, the picker always works. */
  onFiles?(files: File[]): void;
  accept?: string;
  multiple?: boolean;
  /** Where it ends: `tile` closes an Asset grid as the Asset card's Add
   * (35:485), `row` closes a Style list as its Add row (40:2819). Without
   * one, the plain Add slot (2175:1397). */
  variant?: "tile" | "row";
  style?: React.CSSProperties;
}

/** The dashed Add slot that ends every collection (13:9455): radius/lg, a
 * hairline dashed edge in text/secondary, a 16 plus 8 before the label in
 * Label/M, as a button draws its icon. A file slot takes a drop too, and
 * lights up under one (PHASE-6 §9 D9). */
export function AddSlot({
  label,
  detail,
  onClick,
  onFiles,
  accept,
  multiple,
  variant,
  style,
}: AddSlotProps) {
  const drop = useFileDrop((files) => onFiles?.(files));

  const body =
    variant === "tile" ? (
      <>
        <span className="sp-bs-add__tile" aria-hidden>
          <PlusIcon size={16} className="ui-icon" />
        </span>
        <span className="t-label-m">{label}</span>
        {detail && <span className="t-caption-m sp-bs-add__detail">{detail}</span>}
      </>
    ) : (
      <>
        <span className="sp-bs-add__label">
          <PlusIcon size={16} className="ui-icon" aria-hidden />
          <span className={variant === "row" ? "t-label-s" : "t-label-m"}>{label}</span>
        </span>
        {detail && <span className="t-caption-m sp-bs-add__detail">{detail}</span>}
      </>
    );

  if (onFiles) {
    return (
      <label
        {...drop.bind}
        data-active={drop.active}
        className="ui-ring sp-bs-add"
        data-variant={variant}
        style={style}
      >
        {body}
        {/* sr-only, not hidden: a display:none input can't take keyboard
            focus, and the slot must open from the keyboard too. */}
        <input
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          aria-label={label}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) onFiles(files);
            e.target.value = "";
          }}
        />
      </label>
    );
  }

  return (
    <button
      type="button"
      className="ui-reset ui-ring sp-bs-add"
      data-variant={variant}
      style={style}
      onClick={onClick}
    >
      {body}
    </button>
  );
}
