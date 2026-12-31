import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TemplateSchema } from "@/lib/types";
import { trackInputModality } from "../primitives/inputModality";

vi.mock("../TemplateThumbnail", () => ({
  TemplateThumbnail: () => <span data-testid="thumb" />,
}));

const { BuilderTemplateCard, variationDots } = await import("./BuilderTemplateCard");

const T0 = "2026-11-25T10:00:00.000Z";
const schema = (status: TemplateSchema["status"]): TemplateSchema => ({
  id: `tpl-${status}`,
  companyId: "co-1",
  name: status === "draft" ? "Hiring post" : "Event promo",
  description: "",
  category: "Events",
  tags: [],
  status,
  canvasWidth: 1080,
  canvasHeight: 1920,
  backgroundUrl: "",
  fields: [],
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
});

afterEach(() => vi.restoreAllMocks());

describe("BuilderTemplateCard", () => {
  it("says Draft on a draft, beside its meta line", () => {
    const { container } = render(
      <BuilderTemplateCard template={schema("draft")} exports={0} menu={[]} onOpen={() => {}} />,
    );
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(container.querySelectorAll(".ui-badge")).toHaveLength(1);
    expect(screen.getByText("Events · Story")).toBeTruthy();
  });

  it("shows a published template's exports and no Badge", () => {
    const { container } = render(
      <BuilderTemplateCard
        template={schema("published")}
        exports={56}
        menu={[]}
        onOpen={() => {}}
      />,
    );
    expect(container.querySelector(".ui-badge")).toBeNull();
    expect(screen.getByText("56 exports")).toBeTruthy();
  });

  it("dots the variations' colors, the default first, at most three", () => {
    const t: TemplateSchema = {
      ...schema("published"),
      backgroundColor: "#111111",
      variants: [
        { id: "b", name: "Paper", backgroundColor: "#FFFFFF", overrides: {} },
        { id: "a", name: "Midnight", isDefault: true, overrides: {} },
        { id: "c", name: "Clouds", backgroundColor: "#DDEEFF", overrides: {} },
        { id: "d", name: "Mint", backgroundColor: "#CCFFEE", overrides: {} },
      ],
    };
    expect(variationDots(t)).toEqual(["#111111", "#FFFFFF", "#DDEEFF"]);
    expect(variationDots(schema("published"))).toEqual([]);
  });

  it("reads its name before More, so the keyboard reaches the card first", () => {
    render(
      <BuilderTemplateCard
        template={schema("published")}
        exports={0}
        menu={[]}
        onOpen={() => {}}
      />,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons[0].textContent).toBe("Event promo");
    expect(buttons[1].getAttribute("aria-label")).toBe("More actions for Event promo");
  });

  // Half out of the window, a card that moved while More was held down slid a
  // row of the menu under the pointer, and letting go chose it.
  it.each(["grid", "list"] as const)(
    "comes in whole for the keyboard and stays put for a press on More, in the %s",
    async (view) => {
      trackInputModality();
      const seen: Element[] = [];
      vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
        seen.push(this);
      });
      const remove = vi.fn();
      render(
        <BuilderTemplateCard
          view={view}
          template={schema("published")}
          exports={0}
          menu={[{ items: [{ label: "Delete", onSelect: remove }] }]}
          onOpen={() => {}}
        />,
      );
      const card = screen.getByRole("article");
      const more = screen.getByRole("button", { name: "More actions for Event promo" });

      await userEvent.click(more);
      expect(await screen.findByRole("menuitem", { name: "Delete" })).toBeTruthy();
      expect(seen).toEqual([]);
      expect(remove).not.toHaveBeenCalled();
      await userEvent.keyboard("{Escape}");

      seen.length = 0;
      (document.activeElement as HTMLElement).blur();
      await userEvent.tab();
      expect(document.activeElement?.textContent).toBe("Event promo");
      expect(seen).toEqual([card]);
    },
  );
});

describe("TemplateListRow (view=list)", () => {
  it("lays out the size, exports, last edit and status, and opens from its name", () => {
    const onOpen = vi.fn();
    render(
      <BuilderTemplateCard
        view="list"
        template={schema("published")}
        exports={56}
        menu={[]}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByText("1080 × 1920")).toBeTruthy();
    expect(screen.getByText("56 exports")).toBeTruthy();
    expect(screen.getByText(/^Edited /)).toBeTruthy();
    expect(screen.getByText("Published")).toBeTruthy();
    screen.getByRole("button", { name: "Event promo" }).click();
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("says Draft for a draft", () => {
    render(
      <BuilderTemplateCard
        view="list"
        template={schema("draft")}
        exports={0}
        menu={[]}
        onOpen={() => {}}
      />,
    );
    expect(screen.getByText("Draft")).toBeTruthy();
  });
});
