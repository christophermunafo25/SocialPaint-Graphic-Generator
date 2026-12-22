// The fill page in the app (the member variant of TemplateFill). The public
// link renders the same component; PublicFillPage.test.tsx covers it there.

import React, { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FieldValues, TemplateField, TemplateSchema } from "@/lib/types";

// The canvas is the renderer's business, and happy-dom has none. Its export
// answers as a finished download would, once the gate (when a test sets
// one) opens.
const exportGate = vi.hoisted(() => ({ wait: null as Promise<void> | null }));
vi.mock("./SchemaRenderer", () => ({
  SchemaRenderer: React.forwardRef(function Stub(_props, ref) {
    React.useImperativeHandle(ref, () => ({
      exportPng: async () => {
        if (exportGate.wait) await exportGate.wait;
        return "downloaded";
      },
    }));
    return <div data-testid="graphic" />;
  }),
}));

const { TemplateFill } = await import("./TemplateFill");

const T0 = "2026-11-25T10:00:00.000Z";
const field = (fieldKey: string, over: Partial<TemplateField> = {}): TemplateField => ({
  id: fieldKey,
  label: fieldKey[0].toUpperCase() + fieldKey.slice(1),
  fieldKey,
  type: "text",
  x: 0,
  y: 0,
  width: 400,
  height: 60,
  ...over,
});
const TEMPLATE: TemplateSchema = {
  id: "tpl-1",
  companyId: "co-1",
  name: "Product launch",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields: [field("headline")],
  captionTemplate: "{headline}",
  createdAt: T0,
  updatedAt: T0,
};

function FillPage({ template = TEMPLATE }: { template?: TemplateSchema }) {
  const [values, setValues] = useState<FieldValues>({});
  return (
    <TemplateFill
      template={template}
      brandKit={null}
      values={values}
      onValuesChange={setValues}
      instrument={false}
    />
  );
}

afterEach(() => {
  exportGate.wait = null;
});

// A joined line (migration 0055): Title and Organization, 20 characters
// between them, joiners included.
const SPEAKER: TemplateSchema = {
  ...TEMPLATE,
  fields: [
    field("role", {
      maxLength: 20,
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    }),
  ],
  captionTemplate: "{role}",
};

describe("TemplateFill, a joined line", () => {
  it("lets each entry take the line's limit and says when they run past it together", async () => {
    render(<FillPage template={SPEAKER} />);
    const title = screen.getByLabelText("Title");
    const organization = screen.getByLabelText("Organization");
    expect(title.getAttribute("maxlength")).toBe("20");
    expect(organization.getAttribute("maxlength")).toBe("20");
    await userEvent.type(title, "Chief of staff");
    await userEvent.type(organization, "Northwind");
    // Said on the entry being typed, as it happens.
    expect(organization.getAttribute("aria-invalid")).toBe("true");
    expect(title.getAttribute("aria-invalid")).not.toBe("true");
    expect(
      screen.getByText("Title and Organization are 25 characters together and the limit is 20."),
    ).toBeTruthy();
    // Download waits, and takes the person to it.
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(screen.queryByRole("button", { name: "Download again" })).toBeNull();
    expect(document.activeElement).toBe(organization);
    await userEvent.clear(organization);
    await userEvent.type(organization, "Acme");
    expect(organization.getAttribute("aria-invalid")).not.toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(await screen.findByRole("button", { name: "Download again" })).toBeTruthy();
  });

  it("counts an entry of spaces as empty", async () => {
    render(<FillPage template={SPEAKER} />);
    const title = screen.getByLabelText("Title");
    await userEvent.type(title, "   ");
    await userEvent.type(screen.getByLabelText("Organization"), "Acme");
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(title.getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByRole("button", { name: "Download again" })).toBeNull();
  });
});

describe("TemplateFill, the fill page", () => {
  it("draws Download as an enabled primary before the headline is in, and an early press marks it", async () => {
    render(<FillPage />);
    const download = screen.getByRole("button", { name: /Download/ });
    expect(download.getAttribute("data-kind")).toBe("primary");
    expect(download.getAttribute("aria-disabled")).toBeNull();
    await userEvent.click(download);
    const headline = screen.getByLabelText("Headline");
    expect(headline.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(headline);
    // No file was made, so the button is still Download, still enabled.
    expect(download.isConnected).toBe(true);
    expect(download.getAttribute("aria-disabled")).toBeNull();
    await userEvent.type(headline, "Meet Acme Pro");
    expect(headline.getAttribute("aria-invalid")).not.toBe("true");
  });

  it("marks Download aria-disabled only while the file is being made", async () => {
    let release!: () => void;
    exportGate.wait = new Promise<void>((resolve) => (release = resolve));
    render(<FillPage />);
    await userEvent.type(screen.getByLabelText("Headline"), "Meet Acme Pro");
    const download = screen.getByRole("button", { name: /Download/ });
    expect(download.getAttribute("aria-disabled")).toBeNull();
    await userEvent.click(download);
    const busy = screen.getByRole("button", { name: /Generating/ });
    expect(busy.getAttribute("aria-disabled")).toBe("true");
    expect(busy.getAttribute("aria-busy")).toBe("true");
    await act(async () => release());
    expect(await screen.findByRole("button", { name: "Download again" })).toBeTruthy();
  });

  it("gives Caption one copy control, Copy in its label row (D19 b)", async () => {
    render(<FillPage />);
    await userEvent.type(screen.getByLabelText("Headline"), "Meet Acme Pro");
    expect((screen.getByLabelText("Caption") as HTMLTextAreaElement).value).toBe("Meet Acme Pro");
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy caption" })).toBeNull();
  });
});
