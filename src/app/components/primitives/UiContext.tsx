import React, { createContext, useContext } from "react";

/** Where a piece of chrome sits: the app, or the template editor, whose
 * Context mode (D38) keeps fields and buttons at 5 and cards and pop-ups at
 * 8. The editor root carries data-context="editor" for everything inside
 * it; content a Radix portal moves to the page body leaves that subtree, so
 * the Modal and the colour popover read this and carry the attribute
 * themselves. */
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
