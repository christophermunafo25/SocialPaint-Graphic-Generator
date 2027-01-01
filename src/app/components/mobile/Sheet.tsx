import React, { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CloseIcon } from "@/app/components/icons";
import { cx } from "../primitives/cx";
import { focusBack } from "../primitives/focusBack";
import { IconButton } from "../primitives/IconButton";

/** How far a drag down has to travel before the Sheet closes on release. */
const DRAG_CLOSE_PX = 72;

export interface SheetProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  title: React.ReactNode;
  children: React.ReactNode;
  /** Options (a list of Touch rows) or Field (a Touch Text area and Done). */
  kind?: "options" | "field";
  /** Where focus goes when the Sheet closes: back to the trigger it opened
   * from, or, for a Sheet opened by hand, where this names. */
  returnFocus?: React.RefObject<HTMLElement | null>;
  closeLabel?: string;
  className?: string;
  /** The control that opens it. Radix hands it aria-expanded and gives
   * focus back to it on close. */
  trigger?: React.ReactElement;
  /** Set true before closing when the chosen action moves focus itself
   * (it opens an editor), so the Sheet leaves focus where it lands. */
  skipReturnFocus?: React.MutableRefObject<boolean>;
}

/** Sheet (Figma 2053:197): a panel that rises from the bottom of a phone
 * screen. Solid surface/raised under Elevation/Overlay with the card's edge
 * (D45), radius/card on its top corners, a 36 by 4 grabber on
 * border/strong, the title and a Close icon button, then the content over
 * the bottom safe area. Behind it surface/backdrop blurs the page. Focus
 * moves in, is trapped, and goes back to the trigger on close; Escape, a
 * tap on the backdrop or a drag down closes it. */
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  kind = "options",
  returnFocus,
  skipReturnFocus,
  closeLabel = "Close",
  className,
  trigger,
}: SheetProps) {
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const opener = useRef<HTMLButtonElement>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    // Only the grabber and header start a drag, so the list still scrolls;
    // Close keeps its own press.
    if ((e.target as HTMLElement).closest("button")) return;
    start.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (start.current === null) return;
    setDrag(Math.max(0, e.clientY - start.current));
  };
  const onPointerUp = () => {
    if (start.current === null) return;
    const close = drag > DRAG_CLOSE_PX;
    start.current = null;
    setDrag(0);
    if (close) onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && (
        <Dialog.Trigger asChild ref={opener}>
          {trigger}
        </Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="sp-sheet-backdrop" />
        <Dialog.Content
          className={cx("sp-sheet", className)}
          data-kind={kind}
          data-dragging={drag > 0 || undefined}
          aria-describedby={undefined}
          style={drag > 0 ? { transform: `translateY(${drag}px)` } : undefined}
          onCloseAutoFocus={(e) => {
            if (skipReturnFocus?.current) {
              skipReturnFocus.current = false;
              e.preventDefault();
              return;
            }
            const target = returnFocus?.current ?? opener.current;
            if (!target?.isConnected) return;
            e.preventDefault();
            focusBack(target);
          }}
        >
          <div
            className="sp-sheet__drag"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <div className="sp-sheet__grabber" aria-hidden />
            <div className="sp-sheet__header">
              <Dialog.Title className="t-title-section sp-sheet__title">{title}</Dialog.Title>
              <Dialog.Close asChild>
                <IconButton variant="ghost" size="md" icon={CloseIcon} label={closeLabel} />
              </Dialog.Close>
            </div>
          </div>
          <div className="sp-sheet__content">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
