import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { TemplateField } from "@/lib/types";
import type { ChatDraft } from "@/lib/generate/chat";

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

describe("EditorPanel on a joined line", () => {
  const role: TemplateField = {
    id: "f-role",
    label: "Role",
    fieldKey: "role",
    type: "text",
    x: 0,
    y: 0,
    width: 1000,
    height: 120,
    maxLength: 20,
    entries: [
      { key: "title", label: "Title" },
      { key: "organization", label: "Organization" },
    ],
  };
  const values = { title: "Chief of staff", organization: "Northwind" };
  const draft: ChatDraft = {
    id: "a",
    proposal: {
      templateId: "t-1",
      templateName: "Speaker card",
      values,
      caption: "",
      why: "",
      imageFieldsNeeded: [],
    },
    schema: {
      id: "t-1",
      companyId: "co-1",
      name: "Speaker card",
      description: "",
      category: "",
      tags: [],
      status: "published",
      canvasWidth: 1080,
      canvasHeight: 1350,
      backgroundUrl: "",
      fields: [role],
      captionTemplate: "",
      createdAt: "2026-12-16T00:00:00Z",
      updatedAt: "2026-12-16T00:00:00Z",
    },
    canvas: { width: 1080, height: 1350 },
    values,
  };

  it("says when the entries run past the limit they share", () => {
    render(
      <EditorPanel
        drafts={[draft]}
        photo={null}
        selectedDraftId="a"
        onSelectDraft={() => {}}
        onEdit={() => {}}
        onClose={() => {}}
        presentation="inline"
      />,
    );
    // Said on the last entry holding text, the one its control points at.
    const organization = screen.getByLabelText("Organization");
    expect(organization.getAttribute("aria-invalid")).toBe("true");
    const said = document.getElementById(organization.getAttribute("aria-describedby") ?? "");
    expect(said?.textContent).toBe(
      "Title and Organization are 25 characters together and the limit is 20.",
    );
  });
});
