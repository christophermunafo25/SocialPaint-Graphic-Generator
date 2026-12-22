import React, { createContext, useContext, useRef, useState } from "react";
import { Sheet } from "./Sheet";

/** Set inside a Menu drawn as a Sheet: a Menu item renders as a Touch row
 * and closes the Sheet when chosen (Menu.tsx). */
export const SheetMenuContext = createContext<{
  close(opts?: { keepFocus?: boolean }): void;
} | null>(null);

export function useSheetMenu(): { close(opts?: { keepFocus?: boolean }): void } | null {
  return useContext(SheetMenuContext);
}

/** A Menu on a phone with a coarse pointer (Sheet 2053:197, Kind=Options):
 * the same trigger opens a Sheet holding the menu's items as Touch rows. */
export function SheetMenu({
  trigger,
  title,
  open: openProp,
  onOpenChange,
  children,
}: {
  trigger: React.ReactElement;
  title: string;
  open?: boolean;
  onOpenChange?(open: boolean): void;
  children: React.ReactNode;
}) {
  const [own, setOwn] = useState(false);
  const skipReturnFocus = useRef(false);
  const open = openProp ?? own;
  const set = (next: boolean) => {
    setOwn(next);
    onOpenChange?.(next);
  };
  return (
    <Sheet
      open={open}
      onOpenChange={set}
      title={title}
      trigger={trigger}
      skipReturnFocus={skipReturnFocus}
    >
      <SheetMenuContext.Provider
        value={{
          close: (opts) => {
            skipReturnFocus.current = !!opts?.keepFocus;
            set(false);
          },
        }}
      >
        <div className="sp-touch-list" role="menu" aria-label={title}>
          {children}
        </div>
      </SheetMenuContext.Provider>
    </Sheet>
  );
}
