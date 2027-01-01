import React from "react";
import { ThemeDarkIcon, ThemeLightIcon } from "@/app/components/icons";
import { useOptionalColorScheme } from "@/lib/colorScheme";
import { Tooltip } from "../primitives";

/** The theme switch (D59, J82; Theme toggle 24:445), at the end of every
 * page's top bar: one button holding a sun and a moon, with the one showing
 * lit. A press sets the other theme at once and keeps it. It goes by what is
 * showing, so on System it starts from the computer's own theme; System
 * itself is chosen in Settings. Outside the app it draws nothing. */
export function ThemeSwitch() {
  const color = useOptionalColorScheme();
  if (!color) return null;
  const dark = color.resolved === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Tooltip label={label} placement="bottom">
      <button
        type="button"
        className="ui-reset ui-fill ui-ring sp-theme-switch"
        aria-label={label}
        onClick={() => color.setScheme(dark ? "light" : "dark")}
      >
        <span className="sp-theme-switch__half" data-lit={!dark || undefined}>
          <ThemeLightIcon size={16} className="ui-icon" />
        </span>
        <span className="sp-theme-switch__half" data-lit={dark || undefined}>
          <ThemeDarkIcon size={16} className="ui-icon" />
        </span>
      </button>
    </Tooltip>
  );
}
