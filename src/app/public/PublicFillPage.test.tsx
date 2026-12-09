// The public link page renders the fill page's form in its public
// configuration (new look, Phase 4). It reads an Edge Function, so it
// cannot render on the local backend; this test stands in for the
// screenshot loop there.

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BrandKit, TemplateField, TemplateSchema } from "@/lib/types";
import type { PublicPage, PublicTemplate } from "@/lib/publicLink/client";
import { saveDraft } from "@/lib/publicLink/draft";

vi.mock("@/lib/publicLink/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/publicLink/client")>()),
  fetchPublicTemplate: vi.fn(),
  recordPublicDownload: vi.fn(),
  recordPublicShare: vi.fn(),
}));
// The canvas itself is the renderer's business, and happy-dom has none. Its
// export answers as a finished download would, once the gate (when a test
// sets one) opens.
const exportGate = vi.hoisted(() => ({ wait: null as Promise<void> | null }));
vi.mock("../components/SchemaRenderer", () => ({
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

const { fetchPublicTemplate } = await import("@/lib/publicLink/client");
const { PublicFillPage } = await import("./PublicFillPage");

const T0 = "2026-10-04T10:00:00.000Z";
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
  fields: [field("headline"), field("photo", { type: "image", optional: true })],
  captionTemplate: "{headline}",
  createdAt: T0,
  updatedAt: T0,
};
const payload = (over: Partial<PublicTemplate> = {}): PublicTemplate => ({
  template: TEMPLATE,
  brandKit: null as unknown as BrandKit,
  fontAssets: [],
  allowUploads: true,
  assetTtlSeconds: 3600,
  pinnedVariantId: null,
  workspace: null,
  page: null,
  ...over,
});
const page = (over: Partial<PublicPage> = {}): PublicPage => ({
  heading: null,
  message: null,
  pageColor: null,
  stageColor: null,
  buttonColor: null,
  ...over,
});

// Node's own localStorage global shadows the DOM's here; the draft gets an
// in-memory one.
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (k) => items.get(k) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (k) => void items.delete(k),
    setItem: (k, v) => void items.set(k, String(v)),
  };
}
beforeEach(() => {
  const storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
});
afterEach(() => {
  vi.mocked(fetchPublicTemplate).mockReset();
  vi.unstubAllGlobals();
  exportGate.wait = null;
});

describe("PublicFillPage", () => {
  it("renders the Details panel with every field at once and no header buttons", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    expect(await screen.findByRole("heading", { name: "Details" })).toBeTruthy();
    for (const name of ["Use AI to assist", "Bulk fill", "Public link"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    // The headline and the photo together, then Download PNG.
    expect(screen.getByLabelText("Headline")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Photo: Add a photo/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Download PNG/ })).toBeTruthy();
  });

  it("draws Download PNG as an enabled primary before the headline is in, and an early press marks it", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const download = await screen.findByRole("button", { name: /Download PNG/ });
    expect(download.getAttribute("data-kind")).toBe("primary");
    expect(download.getAttribute("aria-disabled")).toBeNull();
    await userEvent.click(download);
    const headline = screen.getByLabelText("Headline");
    expect(headline.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(headline);
    // No file was made, so the button is still Download PNG, still enabled.
    expect(download.isConnected).toBe(true);
    expect(download.getAttribute("aria-disabled")).toBeNull();
    await userEvent.type(headline, "Meet Acme Pro");
    expect(headline.getAttribute("aria-invalid")).not.toBe("true");
  });

  it("marks Download PNG aria-disabled only while the file is being made", async () => {
    let release!: () => void;
    exportGate.wait = new Promise<void>((resolve) => (release = resolve));
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    const download = screen.getByRole("button", { name: /Download PNG/ });
    expect(download.getAttribute("aria-disabled")).toBeNull();
    await userEvent.click(download);
    const busy = screen.getByRole("button", { name: /Generating/ });
    expect(busy.getAttribute("aria-disabled")).toBe("true");
    expect(busy.getAttribute("aria-busy")).toBe("true");
    await act(async () => release());
    expect(await screen.findByRole("button", { name: "Download again" })).toBeTruthy();
  });

  it("swaps Download PNG for Download again and Post to LinkedIn once a file exists", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.click(screen.getByRole("button", { name: /Download PNG/ }));
    const again = await screen.findByRole("button", { name: "Download again" });
    expect(screen.getByRole("button", { name: "Post to LinkedIn" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Download PNG/ })).toBeNull();
    // The person's place moves on to the button that took Download PNG's.
    expect(document.activeElement).toBe(again);
  });

  it("keeps the download toast up for its time, and a second download restarts it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
      render(<PublicFillPage token="tok" />);
      await user.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
      await user.click(screen.getByRole("button", { name: /Download PNG/ }));
      expect(await screen.findByText(/Graphic downloaded/)).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      await user.click(screen.getByRole("button", { name: "Download again" }));
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      // Past the first toast's 4000, the second keeps its own time.
      expect(screen.getByText(/Graphic downloaded/)).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      // Its time is up: it eases out, then unmounts.
      const leaving = screen.getByText(/Graphic downloaded/).closest(".ui-toast");
      expect(leaving?.hasAttribute("data-leaving")).toBe(true);
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(screen.queryByText(/Graphic downloaded/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers no photo field when the link turns uploads off", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ allowUploads: false }));
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { name: "Details" });
    expect(screen.queryByRole("button", { name: /^Photo:/ })).toBeNull();
    expect(screen.getByLabelText("Headline")).toBeTruthy();
  });

  it("restores the visitor's draft", async () => {
    saveDraft("tok", TEMPLATE.fields, { headline: "Meet Acme Pro" });
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = (await screen.findByLabelText("Headline")) as HTMLInputElement;
    expect(headline.value).toBe("Meet Acme Pro");
    expect((screen.getByLabelText("Caption") as HTMLTextAreaElement).value).toBe("Meet Acme Pro");
    // A restored draft is already kept here.
    expect(screen.getByText(SAVED)).toBeTruthy();
  });

  it("says what it keeps in one status line by Download PNG, once there is something to keep (D19 c)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = await screen.findByLabelText("Headline");
    // The status line holds its place, empty until a value is kept.
    const status = savedLine();
    expect(status.getAttribute("role")).toBe("status");
    expect(status.textContent).toBe("");
    expect(status.closest(".sp-details__footer")?.contains(downloadButton())).toBe(true);
    // The two notes it replaces are gone.
    expect(screen.queryByText(/saved on this device only/)).toBeNull();
    expect(screen.queryByText(/so you can close the tab/)).toBeNull();
    await userEvent.type(headline, "Meet Acme Pro");
    expect(status.textContent).toBe(SAVED);
  });

  it("drops the status once a download clears the draft, until the next entry", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = await screen.findByLabelText("Headline");
    await userEvent.type(headline, "Meet Acme Pro");
    await userEvent.click(downloadButton());
    await screen.findByRole("button", { name: "Download again" });
    expect(savedLine().textContent).toBe("");
    await userEvent.type(headline, "!");
    expect(savedLine().textContent).toBe(SAVED);
  });

  it("shows no status line on a link with nothing to keep", async () => {
    const photoOnly: TemplateSchema = {
      ...TEMPLATE,
      fields: [field("photo", { type: "image", optional: true })],
      captionTemplate: "",
    };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: photoOnly }));
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { name: "Details" });
    expect(document.querySelector(".sp-fill__saved")).toBeNull();
  });

  it("says whose page it is: the workspace's logo on the plate its tag asks for (D19 c)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({
        workspace: {
          name: "Acme Studios",
          logo: { url: "https://x.test/logo.png", surfaces: ["light"] },
        },
      }),
    );
    render(<PublicFillPage token="tok" />);
    const logo = await screen.findByRole("img", { name: "Acme Studios" });
    expect(logo.getAttribute("src")).toBe("https://x.test/logo.png");
    expect(logo.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(logo.closest(".sp-public__plate")?.getAttribute("data-surfaces")).toBe("light");
    // At the top of the page, before the form.
    const head = logo.closest(".sp-public__head");
    const form = screen.getByRole("heading", { name: "Details" });
    expect(head?.compareDocumentPosition(form)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("says the workspace's name when it has no logo", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ workspace: { name: "Acme Studios", logo: null } }),
    );
    render(<PublicFillPage token="tok" />);
    const name = await screen.findByText("Acme Studios");
    expect(name.classList.contains("t-label-m")).toBe(true);
    expect(name.closest(".sp-public__head")).toBeTruthy();
  });

  it("draws no header when the link's answer has no workspace", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { name: "Details" });
    expect(document.querySelector(".sp-public__head")).toBeNull();
  });

  it("holds the header's place while the link opens", () => {
    vi.mocked(fetchPublicTemplate).mockReturnValue(new Promise(() => {}));
    render(<PublicFillPage token="tok" />);
    const head = document.querySelector(".sp-public__head");
    expect(head?.getAttribute("aria-hidden")).toBe("true");
    expect(head?.querySelector(".ui-skeleton")).toBeTruthy();
  });

  it("writes the link's heading and message between the header and the form (0053)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({
        workspace: { name: "Acme Studios", logo: null },
        page: page({
          heading: "Tell people you're going",
          message: "Add your name and photo.\nThen post it.",
        }),
      }),
    );
    render(<PublicFillPage token="tok" />);
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Tell people you're going",
    });
    expect(heading.classList.contains("t-title-page")).toBe(true);
    const message = screen.getByText(/Add your name and photo/);
    expect(message.textContent).toBe("Add your name and photo.\nThen post it.");
    const head = screen.getByText("Acme Studios").closest(".sp-public__head");
    const form = screen.getByRole("heading", { name: "Details" });
    expect(head?.compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(heading.compareDocumentPosition(form)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // Their height goes to the graphic's cap, so Download PNG stays in view.
    const root = document.querySelector(".sp-public") as HTMLElement;
    expect(root.style.getPropertyValue("--_public-intro")).toMatch(/^\d+px$/);
  });

  it("draws no h1 when the link has no words of its own", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ page: page({ pageColor: "#F5EBDD" }) }),
    );
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { name: "Details" });
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(document.querySelector(".sp-public__intro")).toBeNull();
    const root = document.querySelector(".sp-public") as HTMLElement;
    expect(root.style.getPropertyValue("--_public-intro")).toBe("");
  });

  it("colors the page, the stage and the button, in the theme the page color needs (0053)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({
        page: page({ pageColor: "#0F172A", stageColor: "#1E293B", buttonColor: "#FDE68A" }),
      }),
    );
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { name: "Details" });
    const root = document.querySelector(".sp-public") as HTMLElement;
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.hasAttribute("data-page-color")).toBe(true);
    expect(root.style.getPropertyValue("--_public-page")).toBe("#0F172A");
    expect(root.style.getPropertyValue("--_public-ink")).toBe("#FFFFFF");
    expect(root.style.getPropertyValue("--_public-stage")).toBe("#1E293B");
    expect(root.style.getPropertyValue("--action-primary")).toBe("#FDE68A");
    expect(root.style.getPropertyValue("--action-on-primary")).toBe("#000000");
  });

  it("keeps the visitor's own theme when the link sets no page color", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ page: page({ buttonColor: "#1D4ED8" }) }),
    );
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { name: "Details" });
    const root = document.querySelector(".sp-public") as HTMLElement;
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(root.hasAttribute("data-page-color")).toBe(false);
    expect(root.style.getPropertyValue("--action-primary")).toBe("#1D4ED8");
  });

  it("gives Caption one copy control, Copy in its label row (D19 b)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy caption" })).toBeNull();
  });
});

const SAVED = "Saved on this device";
const downloadButton = () => screen.getByRole("button", { name: /Download PNG/ });
const savedLine = () => document.querySelector(".sp-fill__saved") as HTMLElement;
