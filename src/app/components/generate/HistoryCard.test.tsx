import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { TemplateSchema } from "@/lib/types";

// The draft is the renderer's business; the card's well is what is under
// test.
vi.mock("../TemplateThumbnail", () => ({
  TemplateThumbnail: () => <span data-testid="thumb" />,
}));

const { HistoryCard } = await import("./HistoryCard");

const T0 = "2026-11-25T10:00:00.000Z";
const SCHEMA: TemplateSchema = {
  id: "tpl-1",
  companyId: "co-1",
  name: "Stat highlight",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields: [],
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
};
const META = { platforms: "LinkedIn", date: "Today" };

function card(props: Partial<React.ComponentProps<typeof HistoryCard>> = {}) {
  return render(
    <HistoryCard title="Launch week" meta={META} preview={null} onOpen={() => {}} {...props} />,
  );
}

describe("HistoryCard", () => {
  it("shows Generate's area icon in the well of a chat that made no draft (D19 e)", () => {
    const { container } = card();
    const stage = container.querySelector(".sp-gen-card__stage");
    const icon = stage?.querySelector("svg.sp-gen-card__empty");
    expect(icon).toBeTruthy();
    // The area's own glyph, SquarePen since D19 (f), at 18.
    expect(icon?.classList.contains("lucide-square-pen")).toBe(true);
    expect(icon?.getAttribute("width")).toBe("18");
    expect(stage?.querySelector(".sp-gen-card__graphic")).toBeNull();
    // Still one button, named for the chat.
    expect(screen.getByRole("button", { name: "Open Launch week" })).toBeTruthy();
  });

  it("keeps the draft's box, and no icon, while a template loads or once it is gone", () => {
    const { container } = card({ aspect: 0.8 });
    expect(container.querySelector(".sp-gen-card__graphic")).toBeTruthy();
    expect(container.querySelector(".sp-gen-card__empty")).toBeNull();
  });

  it("paints the draft, with no icon, once there is one", () => {
    const { container } = card({ preview: { schema: SCHEMA, values: {} } });
    expect(screen.getByTestId("thumb")).toBeTruthy();
    expect(container.querySelector(".sp-gen-card__empty")).toBeNull();
  });

  it("draws no icon while loading", () => {
    const { container } = render(<HistoryCard state="loading" />);
    expect(container.querySelector(".sp-gen-card__empty")).toBeNull();
  });
});
