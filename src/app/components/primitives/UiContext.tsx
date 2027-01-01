import React, { createContext, useContext } from "react";

/** Where a piece of chrome sits: the app, or the template editor, whose
 * Context mode (D38, J74) keeps its tighter sizes and corners. The editor
 * root carries data-context="editor" for everything inside it. A menu or the
 * colour popover leaves that subtree for the page body, so each reads this
 * and carries the attribute itself. A Modal opens above the editor and looks
 * like every other dialog, so it sets the value back to the app. */
export type UiContextName = "app" | "editor";

const UiContextValue = createContext<UiContextName>("app");

export function UiContextProvider({
  value,
  children,
}: {
  value: UiContextName;
  children: React.ReactNode;
}) {
  return <UiContextValue.Provider value={value}>{children}</UiContextValue.Provider>;
}

/** The data-context attribute for portaled content: set in the editor,
 * absent in the app. */
export function useUiContextAttr(): { "data-context"?: "editor" } {
  return useContext(UiContextValue) === "editor" ? { "data-context": "editor" } : {};
}
