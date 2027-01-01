import { render, waitFor } from "@testing-library/react";
import React, { useRef } from "react";
import { describe, expect, it } from "vitest";
import { useSheetInert } from "./useSheetInert";

/** The app shell round a chat, as the page lays it out at a width where the
 * editor is a sheet: the sidebar, then the panel with its bar, the chat, the
 * sheet beside it and the footer links. */
function Shell({ sheet, bar = true }: { sheet: boolean; bar?: boolean }) {
  const chat = useRef<HTMLDivElement>(null);
  useSheetInert(sheet, chat);
  return (
    <div className="sp-appshell">
      <aside data-testid="sidebar" />
      <main data-testid="main">
        <div className="sp-frame">
          {bar && <div className="sp-frame__head" data-testid="bar" />}
          <div className="sp-frame__scroll">
            <div ref={chat} data-testid="chat" />
            {sheet && <div role="dialog" />}
            <footer className="sp-frame__foot" data-testid="links" />
          </div>
        </div>
      </main>
    </div>
  );
}

const inert = (view: ReturnType<typeof render>) =>
  ["sidebar", "bar", "chat", "links", "main"].filter(
    (id) => (view.queryByTestId(id) as HTMLElement | null)?.inert,
  );

describe("useSheetInert", () => {
  it("holds the top bar, the links, the chat and the sidebar while the sheet is up", () => {
    const view = render(<Shell sheet={false} />);
    expect(inert(view)).toEqual([]);
    view.rerender(<Shell sheet />);
    expect(inert(view)).toEqual(["sidebar", "bar", "chat", "links"]);
    expect((view.getByRole("dialog") as HTMLElement).inert).toBeFalsy();
    view.rerender(<Shell sheet={false} />);
    expect(inert(view)).toEqual([]);
  });

  it("holds a bar that arrives while the sheet is up", async () => {
    const view = render(<Shell sheet bar={false} />);
    expect(inert(view)).toEqual(["sidebar", "chat", "links"]);
    view.rerender(<Shell sheet bar />);
    await waitFor(() => expect(inert(view)).toContain("bar"));
  });
});
