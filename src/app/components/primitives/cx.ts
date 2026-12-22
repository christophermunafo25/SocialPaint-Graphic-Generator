/** Joins class names, skipping empty ones. */
export const cx = (...names: Array<string | false | null | undefined>): string =>
  names.filter(Boolean).join(" ");

/** A demo state /dev/ui can set on a primitive (data-demo-state). */
export type DemoStateAttr = "hover" | "pressed" | "selected" | "open" | "focus";

/** The icon slot: a Solar role from @/app/components/icons (or any component
 * taking its props). The primitive sets the size: 16 in chips, tags and compact
 * controls, 18 everywhere else, at the 1.5 stroke (docs/design-system/icons.md). */
export type { IconComponent } from "../icons/solarIcon";
