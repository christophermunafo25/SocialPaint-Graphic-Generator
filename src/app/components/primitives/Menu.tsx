import React, { useEffect, useRef } from "react";
import * as ContextMenu from "@radix-ui/react-context-menu";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { CheckIcon, ChevronRightIcon, MoreIcon } from "@/app/components/icons";
import { cx, type DemoStateAttr, type IconComponent } from "./cx";
import { IconButton } from "./IconButton";
import { trackInputModality } from "./inputModality";
import { useUiContextAttr } from "./UiContext";
import { useSheetMenus } from "@/lib/viewport";
import { SheetMenu, useSheetMenu } from "../mobile/SheetMenu";
import { TouchRow } from "../mobile/TouchRow";

export interface MenuProps {
  /** The control that opens it (an IconButton, a Button). It gets
   * aria-haspopup and aria-expanded from Radix, and holds its selected look
   * while the menu is open. */
  trigger: React.ReactElement;
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  open?: boolean;
  onOpenChange?(open: boolean): void;
  /** Floor on the panel's width (the file draws 200). */
  minWidth?: number;
  "aria-label"?: string;
}

/** Menu (Figma 2213:159) on Radix dropdown-menu: Enter, Space or ArrowDown
 * open it, the arrows move, Escape closes it and hands focus back to the
 * trigger. The item under the pointer or the keyboard takes state/hover,
 * and the keyboard's also takes the ring. */
export function Menu({
  trigger,
  children,
  align = "start",
  side = "bottom",
  open,
  onOpenChange,
  minWidth,
  "aria-label": ariaLabel,
}: MenuProps) {
  useEffect(trackInputModality, []);
  // The portal takes the panel out of the editor's subtree.
  const uiContext = useUiContextAttr();
  // On a phone with a coarse pointer the menu rises as a Sheet of Touch
  // rows (PHASE-L13 step 3).
  const sheet = useSheetMenus();
  if (sheet) {
    return (
      <SheetMenu
        trigger={trigger}
        title={ariaLabel ?? "Options"}
        open={open}
        onOpenChange={onOpenChange}
      >
        {children}
      </SheetMenu>
    );
  }
  return (
    <DropdownMenu.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          {...uiContext}
          className="ui-menu ui-menu--popover"
          align={align}
          side={side}
          sideOffset={4}
          collisionPadding={8}
          aria-label={ariaLabel}
          style={minWidth ? { minWidth } : undefined}
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export interface MenuItemContentProps {
  icon?: IconComponent;
  children: React.ReactNode;
  /** A quiet second label at the trailing end ("Optional"). */
  meta?: React.ReactNode;
  /** A chevron, for an item that opens more. */
  chevron?: boolean;
  /** The current choice: state/selected with a check. */
  selected?: boolean;
}

function MenuItemContent({ icon: Icon, children, meta, chevron, selected }: MenuItemContentProps) {
  return (
    <>
      {Icon && <Icon size={16} className="ui-icon" aria-hidden />}
      <span className="ui-menu-item__label t-body-m">{children}</span>
      {meta && <span className="ui-menu-item__meta t-caption-m">{meta}</span>}
      {chevron && (
        <ChevronRightIcon size={16} className="ui-icon ui-menu-item__chevron" aria-hidden />
      )}
      {selected && <CheckIcon size={16} className="ui-icon" aria-hidden />}
    </>
  );
}

/** Menu row (36:807): a row that opens a choice of its own, the current value
 *  in Caption/M on text/secondary before a 14 chevron. The label is Label/S.
 *  It is a plain button, so a hand-built panel (the Composer's attach menu)
 *  can lay its rows out and move focus itself. */
export interface MenuRowProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value"> {
  icon: React.ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value?: string;
  chevron?: boolean;
}

export function MenuRow({
  icon: Icon,
  label,
  value,
  chevron = true,
  className,
  ...rest
}: MenuRowProps) {
  return (
    <button type="button" className={cx("ui-reset ui-menu-item ui-menu-row", className)} {...rest}>
      <Icon size={16} className="ui-icon" aria-hidden />
      <span className="ui-menu-item__label t-label-s">{label}</span>
      {value && <span className="ui-menu-item__meta t-caption-m">{value}</span>}
      {chevron && (
        <ChevronRightIcon size={14} className="ui-icon ui-menu-item__chevron" aria-hidden />
      )}
    </button>
  );
}

export interface MenuItemProps extends MenuItemContentProps {
  onSelect?(event: Event): void;
  disabled?: boolean;
  className?: string;
}

/** Menu item (Figma 2213:157): 32 tall in Body/M with a 16 icon. Hover
 * and keyboard focus take state/hover, the keyboard's item also takes the
 * ring, and the current choice state/selected with a check. */
export function MenuItem({ onSelect, disabled, className, ...content }: MenuItemProps) {
  const sheet = useSheetMenu();
  if (sheet) {
    return (
      <TouchRow
        role={content.selected ? "menuitemradio" : "menuitem"}
        aria-checked={content.selected ? true : undefined}
        icon={content.icon}
        label={content.children}
        value={content.meta}
        trailing={content.selected ? "check" : content.chevron ? "chevron" : "none"}
        disabled={disabled}
        className={className}
        onClick={() => {
          // As in the dropdown, an onSelect that prevents the default keeps
          // the menu open.
          const event = new Event("select", { cancelable: true });
          onSelect?.(event);
          if (!event.defaultPrevented) sheet.close();
        }}
      />
    );
  }
  return (
    <DropdownMenu.Item
      className={cx("ui-menu-item", className)}
      onSelect={onSelect}
      disabled={disabled}
      data-selected={content.selected || undefined}
    >
      <MenuItemContent {...content} />
    </DropdownMenu.Item>
  );
}

/** A group's heading inside a menu, in Label/Eyebrow (J85). */
export function MenuLabel({ children }: { children: React.ReactNode }) {
  if (useSheetMenu())
    return <div className="ui-menu-label t-label-eyebrow sp-sheet__label">{children}</div>;
  return (
    <DropdownMenu.Label className="ui-menu-label t-label-eyebrow">{children}</DropdownMenu.Label>
  );
}

/** The hairline between a menu's groups. */
export function MenuDivider() {
  if (useSheetMenu()) return <div className="ui-menu-divider" role="separator" />;
  return <DropdownMenu.Separator className="ui-menu-divider" />;
}

/** A Menu's panel and rows without the menu behind them, for a static
 * picture of a menu (/dev/ui). Real menus use Menu and MenuItem. */
export function MenuPanel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cx("ui-menu", className)}>{children}</div>;
}
export function MenuItemStatic({
  className,
  disabled = false,
  "data-demo-state": demoState,
  ...content
}: MenuItemContentProps & {
  className?: string;
  disabled?: boolean;
  "data-demo-state"?: DemoStateAttr;
}) {
  return (
    <div
      className={cx("ui-menu-item", className)}
      data-selected={content.selected || undefined}
      data-disabled={disabled ? "" : undefined}
      data-demo-state={demoState}
    >
      <MenuItemContent {...content} />
    </div>
  );
}
export function MenuLabelStatic({ children }: { children: React.ReactNode }) {
  return <div className="ui-menu-label t-label-eyebrow">{children}</div>;
}
export function MenuDividerStatic() {
  return <div className="ui-menu-divider" />;
}

/** One action in a row's menu. `checked` present (true or false) makes it a
 * radio item with a check on the current one; `destructive` draws it in
 * feedback/error-text (an action Undo can't bring back, PHASE-6 §9 D6). */
export interface RowMenuAction {
  label: string;
  onSelect(): void;
  /** A leading 16 icon (the Creator's row menu, 329:2206). */
  icon?: IconComponent;
  disabled?: boolean;
  destructive?: boolean;
  checked?: boolean;
  /** The action moves focus itself (it opens an editor), so the menu
   * doesn't hand focus back to its trigger as it closes. */
  movesFocus?: boolean;
}

/** A group of actions, with an optional label above it; groups are
 * separated by a divider. */
export interface RowMenuGroup {
  label?: string;
  items: RowMenuAction[];
}

type MenuKit = {
  Item: typeof DropdownMenu.Item;
  Label: typeof DropdownMenu.Label;
  Separator: typeof DropdownMenu.Separator;
};

const DROPDOWN: MenuKit = DropdownMenu;
const CONTEXT: MenuKit = ContextMenu as unknown as MenuKit;

function RowMenuItems({
  groups,
  kit,
  onChosen,
}: {
  groups: RowMenuGroup[];
  kit: MenuKit;
  onChosen(item: RowMenuAction): void;
}) {
  return (
    <>
      {groups.map((g, gi) => (
        <React.Fragment key={gi}>
          {gi > 0 && <kit.Separator className="ui-menu-divider" />}
          {g.label && <kit.Label className="ui-menu-label t-label-eyebrow">{g.label}</kit.Label>}
          {g.items.map((item) => (
            <kit.Item
              key={item.label}
              className="ui-menu-item"
              disabled={item.disabled}
              // Only a choice overrides Radix's own role: an explicit
              // undefined would erase "menuitem".
              {...(item.checked !== undefined
                ? { role: "menuitemradio", "aria-checked": item.checked }
                : {})}
              data-selected={item.checked || undefined}
              data-destructive={item.destructive || undefined}
              onSelect={() => {
                onChosen(item);
                item.onSelect();
              }}
            >
              <MenuItemContent icon={item.icon} selected={item.checked}>
                {item.label}
              </MenuItemContent>
            </kit.Item>
          ))}
        </React.Fragment>
      ))}
    </>
  );
}

/** A row menu's groups as Touch rows in a Sheet. */
function SheetRowMenuItems({ groups }: { groups: RowMenuGroup[] }) {
  const sheet = useSheetMenu();
  return (
    <>
      {groups.map((g, gi) => (
        <React.Fragment key={gi}>
          {gi > 0 && <div className="ui-menu-divider" role="separator" />}
          {g.label && (
            <div className="ui-menu-label t-label-eyebrow sp-sheet__label">{g.label}</div>
          )}
          {g.items.map((item) => (
            <TouchRow
              key={item.label}
              role={item.checked !== undefined ? "menuitemradio" : "menuitem"}
              aria-checked={item.checked}
              icon={item.icon}
              label={item.label}
              trailing={item.checked ? "check" : "none"}
              disabled={item.disabled}
              data-destructive={item.destructive || undefined}
              onClick={() => {
                sheet?.close({ keepFocus: item.movesFocus });
                item.onSelect();
              }}
            />
          ))}
        </React.Fragment>
      ))}
    </>
  );
}

/** A row's "More actions" menu: a ghost Small icon button with the
 * ellipsis, shown at rest, and its menu, aligned to the trigger's end. The
 * trigger holds its selected look while the menu is open, and keeps the
 * .ui-rowmenu class as a hook for the rows that place or refocus it. Wrap the row in `RowContextMenu` with the same groups so
 * a right-click opens the same menu at the pointer (PHASE-6 §9 D7). */
export function RowMenu({
  groups,
  label,
  className,
  disabled = false,
  variant = "ghost",
  icon = MoreIcon,
  size = "sm",
}: {
  groups: RowMenuGroup[];
  /** 28 in rows and cards; 32 in the Phone header. */
  size?: "sm" | "md";
  /** The trigger's glyph: More by default; a rail section's own menu
   * (Text styles) shows what it opens. */
  icon?: IconComponent;
  /** Names the trigger and the menu: "More actions for Montserrat". */
  label: string;
  className?: string;
  /** Ghost in a row; Secondary (filled) where it sits over a graphic, as
   * on the admin Template card (21:45); Outline among a page's buttons in
   * the top bar. */
  variant?: "ghost" | "filled" | "outline";
  /** The trigger disabled, with no menu (the viewer's own row in People). */
  disabled?: boolean;
}) {
  const chosen = useRef<RowMenuAction | null>(null);
  useEffect(trackInputModality, []);
  const uiContext = useUiContextAttr();
  const sheet = useSheetMenus();
  if (sheet && !disabled) {
    return (
      <SheetMenu
        title={label}
        trigger={
          <IconButton
            variant={variant}
            size={size}
            icon={icon}
            label={label}
            className={cx("ui-rowmenu", className)}
          />
        }
      >
        <SheetRowMenuItems groups={groups} />
      </SheetMenu>
    );
  }
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <IconButton
          variant={variant}
          size={size}
          icon={icon}
          label={label}
          className={cx("ui-rowmenu", className)}
          disabled={disabled}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          {...uiContext}
          className="ui-menu ui-menu--popover"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          aria-label={label}
          onCloseAutoFocus={(e) => {
            if (chosen.current?.movesFocus) e.preventDefault();
            chosen.current = null;
          }}
        >
          <RowMenuItems groups={groups} kit={DROPDOWN} onChosen={(i) => (chosen.current = i)} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Right-click on `children` (a card or row) opens its menu at the pointer,
 * as the trigger's does: the arrows move, Escape closes. */
export function RowContextMenu({
  groups,
  label,
  children,
  disabled = false,
}: {
  groups: RowMenuGroup[];
  label: string;
  /** One element; it receives the context-menu handler. */
  children: React.ReactElement;
  /** While the row is being edited, the browser's own menu shows instead. */
  disabled?: boolean;
}) {
  const chosen = useRef<RowMenuAction | null>(null);
  useEffect(trackInputModality, []);
  const uiContext = useUiContextAttr();
  return (
    <ContextMenu.Root modal={false}>
      <ContextMenu.Trigger asChild disabled={disabled}>
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content
          {...uiContext}
          className="ui-menu ui-menu--popover"
          collisionPadding={8}
          aria-label={label}
          onCloseAutoFocus={(e) => {
            if (chosen.current?.movesFocus) e.preventDefault();
            chosen.current = null;
          }}
        >
          <RowMenuItems groups={groups} kit={CONTEXT} onChosen={(i) => (chosen.current = i)} />
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
