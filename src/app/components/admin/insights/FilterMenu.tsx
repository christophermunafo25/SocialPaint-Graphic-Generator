import React from "react";
import { useViewportRange } from "@/lib/viewport";
import { Chip, Menu, MenuItem, Select } from "../../primitives";

export interface FilterOption {
  /** null is "all" (the filter's first entry). */
  value: string | null;
  label: string;
}

/** The select's value for "all": its options are strings. */
const ALL = "";

/** One of Insights' filters (41:2657): a Select 160 wide, the current
 * choice checked in its list. Choosing one replaces the filter in
 * the URL. */
export function FilterMenu({
  name,
  value,
  options,
  onChange,
}: {
  /** "Date range", "Template": names the control for assistive tech. */
  name: string;
  value: string | null;
  options: FilterOption[];
  onChange(value: string | null): void;
}) {
  const current = options.find((o) => o.value === value) ?? options[0];
  // On a phone each filter is a Chip, selected while it narrows the page,
  // whose choices open in a Menu (a Sheet on touch) (L13).
  const phone = useViewportRange() === "phone";
  if (phone) {
    return (
      <Menu
        aria-label={name}
        trigger={
          <Chip
            className="sp-in-filter-chip"
            selected={current.value !== null}
            aria-label={`${name}: ${current.label}`}
          >
            {current.label}
          </Chip>
        }
      >
        {options.map((o) => (
          <MenuItem
            key={o.value ?? ALL}
            selected={o.value === current.value}
            onSelect={() => onChange(o.value)}
          >
            {o.label}
          </MenuItem>
        ))}
      </Menu>
    );
  }
  return (
    <Select
      className="sp-in-filter"
      ariaLabel={name}
      value={current.value ?? ALL}
      options={options.map((o) => ({ value: o.value ?? ALL, label: o.label }))}
      onSelect={(next) => onChange(next === ALL ? null : next)}
      menuMinWidth={200}
    />
  );
}
