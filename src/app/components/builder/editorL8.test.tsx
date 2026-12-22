import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import type { TemplateVariant } from "@/lib/types";
import { BackgroundReflowDialog } from "./BackgroundReflowDialog";
import { VariationSwitch } from "./VariationSwitch";

const edge = vi.hoisted(() => ({ resolve: null as null | ((hex: string | null) => void) }));
vi.mock("@/lib/templates/edgeColor", () => ({
  dominantEdgeColor: () =>
    new Promise<string | null>((res) => {
      edge.resolve = res;
    }),
}));
vi.mock("@/lib/render/useSignedUrl", () => ({
  useSignedUrl: (url: string) => ({ url, loading: false }),
}));
vi.mock("../SignedImg", () => ({ SignedImg: () => null }));

const variant = (id: string, name: string): TemplateVariant =>
  ({ id, name, overrides: {} }) as unknown as TemplateVariant;

describe("VariationSwitch", () => {
  const variants = [variant("a", "Light"), variant("b", "Dark"), variant("c", "Old name")];

  function setup(selectedId = "a") {
    const onSelect = vi.fn();
    render(
      <VariationSwitch
        variants={variants}
        selectedId={selectedId}
        colorOf={() => "var(--surface-raised)"}
        onSelect={onSelect}
        onAdd={vi.fn()}
        onRemove={vi.fn()}
        onSetDefault={vi.fn()}
      />,
    );
    return { onSelect };
  }

  it("numbers variations and never shows their stored names", () => {
    setup();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.textContent)).toEqual(["Variation 1", "Variation 2", "Variation 3"]);
    expect(screen.queryByText("Dark")).toBeNull();
    expect(radios[0].getAttribute("aria-checked")).toBe("true");
  });

  it("moves the selection with the arrow keys", async () => {
    const { onSelect } = setup();
    screen.getAllByRole("radio")[0].focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onSelect).toHaveBeenLastCalledWith("b");
  });

  it("offers Add a variation alone with one variation", () => {
    render(
      <VariationSwitch
        variants={[variants[0]]}
        selectedId="a"
        colorOf={() => "var(--surface-raised)"}
        onSelect={vi.fn()}
        onAdd={vi.fn()}
        onRemove={vi.fn()}
        onSetDefault={vi.fn()}
      />,
    );
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByRole("button", { name: "Add a variation" })).toBeTruthy();
  });
});

describe("BackgroundReflowDialog", () => {
  function setup() {
    const props = { onKeep: vi.fn(), onRemove: vi.fn(), onSolid: vi.fn() };
    render(
      <BackgroundReflowDialog
        backgroundUrl="bg.png"
        source={{ width: 1080, height: 1080 }}
        target={{ width: 1080, height: 1920 }}
        hasFigmaProvenance={false}
        {...props}
      />,
    );
    return props;
  }

  it("keeps the image by default", async () => {
    const p = setup();
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(p.onKeep).toHaveBeenCalledTimes(1);
    expect(p.onRemove).not.toHaveBeenCalled();
  });

  it("removes the image when you choose to", async () => {
    const p = setup();
    await userEvent.click(screen.getByRole("radio", { name: /Remove it/ }));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(p.onRemove).toHaveBeenCalledTimes(1);
    expect(p.onKeep).not.toHaveBeenCalled();
  });

  it("decides once when you cancel while the colour is sampled", async () => {
    const p = setup();
    await userEvent.click(screen.getByRole("radio", { name: /solid color/ }));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    edge.resolve?.("#336699");
    await Promise.resolve();
    expect(p.onKeep).toHaveBeenCalledTimes(1);
    expect(p.onSolid).not.toHaveBeenCalled();
  });
});
