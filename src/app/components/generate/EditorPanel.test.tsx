import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// The panel's chrome is what is under test: no brand, no canvas.
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => ({ kit: null }) }));
vi.mock("../SchemaRenderer", () => ({ SchemaRenderer: () => null }));

const { EditorPanel } = await import("./EditorPanel");

describe("EditorPanel, the template chat's Edit details", () => {
  it("keeps the generated caption's own copy button beside the label row's Copy (D19 b)", () => {
    render(
      <EditorPanel
        drafts={[]}
        photo={null}
        selectedDraftId=""
        onSelectDraft={() => {}}
        onEdit={() => {}}
        onClose={() => {}}
        presentation="inline"
        caption={{ value: "Come paint with us", onChange: () => {} }}
      />,
    );
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy caption" })).toBeTruthy();
  });
});
