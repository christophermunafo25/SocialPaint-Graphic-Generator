import React from "react";
import { CheckIcon } from "@/app/components/icons";
import type { IconComponent } from "@/app/components/icons";
import type { PlatformId } from "@/lib/templates/platforms";
import { Chip, PlatformChip } from "./Chips";
import { cx } from "./cx";
import { useRovingSelect } from "./roving";

export interface OptionTileOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  /** A 16 icon role, or a node (a platform mark). */
  icon?: IconComponent | React.ReactNode;
  /** In a chips group, the option is a Platform chip with this mark. */
  platform?: PlatformId;
}

type Layout = "grid" | "full" | "hug" | "chips";

interface TileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  description?: string;
  icon?: IconComponent | React.ReactNode;
  selected: boolean;
  /** The icon over the text, as the library draws a tile on its own (the
   * Image source dialog's choices) and onboarding's groups; other groups
   * keep it beside. */
  stacked?: boolean;
  /** Static demo state for /dev/ui. */
  "data-demo-state"?: "hover" | "focus";
}

const isIcon = (icon: unknown): icon is IconComponent =>
  typeof icon === "function" || (typeof icon === "object" && icon !== null && "render" in icon);

/** Option tile (9:328): a choice drawn as a tile, on action/neutral with a
 * border/strong edge; Selected is state/selected with no edge and, in a
 * group, the check. The check's space is kept in every state, so a hug row
 * never rewraps when a tile is chosen (PHASE-8B §8). */
export const OptionTile = React.forwardRef<HTMLButtonElement, TileProps>(function OptionTile(
  { label, description, icon, selected, stacked = false, className, type = "button", ...rest },
  ref,
) {
  const Icon = isIcon(icon) ? icon : null;
  return (
    <button
      ref={ref}
      type={type}
      className={cx("ui-reset ui-fill ui-ring ui-option-tile", className)}
      data-selected={selected || undefined}
      data-stacked={stacked || undefined}
      {...rest}
    >
      {Icon ? (
        <Icon size={18} className="ui-icon" aria-hidden />
      ) : icon ? (
        <span className="ui-option-tile__mark" aria-hidden>
          {icon as React.ReactNode}
        </span>
      ) : null}
      <span className="ui-option-tile__text">
        <span className="t-label-m">{label}</span>
        {description && <span className="t-caption-m ui-option-tile__desc">{description}</span>}
      </span>
      <CheckIcon size={16} className="ui-icon ui-option-tile__check" aria-hidden />
    </button>
  );
});

/** One option of a group: an Option tile (stacked when the group asks),
 * or a Chip or Platform chip in chips. The group sets the role and its state. */
const GroupOption = React.forwardRef<
  HTMLButtonElement,
  {
    option: OptionTileOption<string>;
    layout: Layout;
    selected: boolean;
    stacked: boolean;
  } & React.ButtonHTMLAttributes<HTMLButtonElement>
>(function GroupOption({ option: o, layout, selected, stacked, ...rest }, ref) {
  if (layout === "chips") {
    // The role carries the state, so the chip's own aria-pressed goes.
    return o.platform ? (
      <PlatformChip ref={ref} platform={o.platform} selected={selected} {...rest}>
        {o.label}
      </PlatformChip>
    ) : (
      <Chip
        ref={ref}
        selected={selected}
        icon={isIcon(o.icon) ? o.icon : undefined}
        aria-pressed={undefined}
        {...rest}
      >
        {o.label}
      </Chip>
    );
  }
  return (
    <OptionTile
      ref={ref}
      selected={selected}
      stacked={stacked}
      label={o.label}
      description={o.description}
      icon={o.icon}
      {...rest}
    />
  );
});

interface GroupBase<T extends string> {
  /** The question that labels the group. */
  "aria-labelledby"?: string;
  "aria-label"?: string;
  options: ReadonlyArray<OptionTileOption<T>>;
  /** grid: two columns (232 at 480); full: one per row; hug: a wrapping row of tiles as wide as their label;
   * chips: a wrapping row of Chips, or Platform chips for options with a
   * platform. */
  layout: Layout;
  /** grid and full tiles with the icon over the text and the check in the
   * corner, as onboarding draws them. */
  stacked?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
}

/** One answer of several: a radio group, one tab stop, the arrows move and
 * choose (PHASE-8B §9 D13). */
export function OptionRadioGroup<T extends string>({
  options,
  value,
  onChange,
  layout,
  stacked = false,
  className,
  ...aria
}: GroupBase<T> & { value: T | undefined; onChange(value: T): void }) {
  const selectedIndex = options.findIndex((o) => o.value === value);
  const { itemProps } = useRovingSelect(options, selectedIndex, (o) => onChange(o.value));
  return (
    <div
      role="radiogroup"
      className={cx("ui-option-group", className)}
      data-layout={layout}
      {...aria}
    >
      {options.map((o, i) => {
        const { ref, ...roving } = itemProps(i);
        return (
          <GroupOption
            key={o.value}
            ref={ref}
            {...roving}
            option={o}
            layout={layout}
            stacked={stacked}
            role="radio"
            aria-checked={o.value === value}
            selected={o.value === value}
            onClick={() => onChange(o.value)}
          />
        );
      })}
    </div>
  );
}

/** Any number of answers: a group of checkboxes, each its own tab stop,
 * Space or Enter toggles. */
export function OptionCheckboxGroup<T extends string>({
  options,
  values,
  onChange,
  layout,
  stacked = false,
  className,
  ...aria
}: GroupBase<T> & { values: readonly T[]; onChange(values: T[]): void }) {
  return (
    <div role="group" className={cx("ui-option-group", className)} data-layout={layout} {...aria}>
      {options.map((o) => {
        const on = values.includes(o.value);
        return (
          <GroupOption
            key={o.value}
            option={o}
            layout={layout}
            stacked={stacked}
            role="checkbox"
            aria-checked={on}
            selected={on}
            onClick={() =>
              onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])
            }
          />
        );
      })}
    </div>
  );
}
