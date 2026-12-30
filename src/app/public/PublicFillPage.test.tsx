// The public link page (Public Link Reimagined, 11:80): the fill panel
// beside the graphic in a post. It reads an Edge Function, so it cannot
// render on the local backend; this test stands in for the screenshot loop
// there.

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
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

// happy-dom cannot decode a picture, so a picked file arrives as its
// downscaled original at once, and the cropper is a stand-in that shows
// which picture it opened on and applies a fixed crop.
vi.mock("@/app/components/imageUpload", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/components/imageUpload")>()),
  readAndDownscale: vi.fn(async () => "data:image/png;base64,ORIGINAL"),
}));
vi.mock("@/app/components/ImageCropper", () => ({
  ImageCropper: ({
    imageSrc,
    onCropComplete,
  }: {
    imageSrc: string;
    onCropComplete(cropped: string): void;
  }) => (
    <div role="dialog" aria-label="Crop image" data-src={imageSrc}>
      <button type="button" onClick={() => onCropComplete("data:image/png;base64,CROPPED")}>
        Apply crop
      </button>
    </div>
  ),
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
  it("renders the fill panel with every field at once and no header buttons", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Product launch" })).toBeTruthy();
    for (const name of ["Use AI to assist", "Bulk fill", "Public link"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    // The headline and the photo together, then Download.
    expect(screen.getByLabelText("Headline")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Photo: Add a photo/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  });

  it("draws Download as an enabled primary before the headline is in, and an early press marks it", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const download = await screen.findByRole("button", { name: "Download" });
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
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    const download = screen.getByRole("button", { name: "Download" });
    expect(download.getAttribute("aria-disabled")).toBeNull();
    await userEvent.click(download);
    const busy = screen.getByRole("button", { name: /Generating/ });
    expect(busy.getAttribute("aria-disabled")).toBe("true");
    expect(busy.getAttribute("aria-busy")).toBe("true");
    await act(async () => release());
    expect(await screen.findByRole("button", { name: "Download again" })).toBeTruthy();
  });

  it("swaps Download for Download again and Post to LinkedIn once a file exists", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    const again = await screen.findByRole("button", { name: "Download again" });
    expect(screen.getByRole("button", { name: "Post to LinkedIn" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
    // The person's place moves on to the button that took Download's.
    expect(document.activeElement).toBe(again);
  });

  it("keeps the download toast up for its time, and a second download restarts it", async () => {
    // Only `advance` moves this clock, and React has settled by the time it
    // resolves. user-event returns on real time instead: on a busy machine it
    // was back before the second toast's timer had started, so the first
    // one's ran out and closed the toast.
    vi.useFakeTimers();
    const advance = (ms: number) =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    const press = async (name: string) => {
      fireEvent.click(screen.getByRole("button", { name }));
      await advance(0);
    };
    const toast = () => {
      const el = screen.queryByText(/Graphic downloaded/)?.closest(".ui-toast");
      if (!el) return "gone";
      return el.hasAttribute("data-leaving") ? "leaving" : "up";
    };
    try {
      vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
      render(<PublicFillPage token="tok" />);
      await advance(0);
      fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "Meet Acme Pro" } });
      await press("Download");
      expect(toast()).toBe("up");
      await advance(3000);
      await press("Download again");
      // Well past the first toast's 4000, the second keeps its own time.
      await advance(3999);
      expect(toast()).toBe("up");
      // Its time is up: it eases out, then unmounts.
      await advance(1);
      expect(toast()).toBe("leaving");
      await advance(500);
      expect(toast()).toBe("gone");
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers no photo field when the link turns uploads off", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ allowUploads: false }));
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { level: 1, name: "Product launch" });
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

  it("says what it keeps in one status line by Download, once there is something to keep (D19 c)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = await screen.findByLabelText("Headline");
    // The status line holds its place, empty until a value is kept.
    const status = savedLine();
    expect(status.getAttribute("role")).toBe("status");
    expect(status.textContent).toBe("");
    expect(status.closest(".sp-pub__foot")?.contains(downloadButton())).toBe(true);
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
    await screen.findByRole("heading", { level: 1, name: "Product launch" });
    expect(document.querySelector(".sp-fill__saved")).toBeNull();
  });

  it("says whose page it is: the workspace's logo, at the top of the panel (D19 c)", async () => {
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
    expect(logo.closest(".sp-pub__logo")?.getAttribute("data-surfaces")).toBe("light");
    const heading = screen.getByRole("heading", { level: 1, name: "Product launch" });
    expect(logo.compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("says the workspace's name when it has no logo", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ workspace: { name: "Acme Studios", logo: null } }),
    );
    render(<PublicFillPage token="tok" />);
    const name = await screen.findByText("Acme Studios");
    expect(name.classList.contains("t-label-m")).toBe(true);
    expect(name.closest(".sp-pub__brand")).toBeTruthy();
  });

  it("leaves the brand row empty when the link's answer has no workspace", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { level: 1, name: "Product launch" });
    expect(document.querySelector(".sp-pub__brand")?.childElementCount).toBe(0);
  });

  it("draws the page's bones while the link opens", () => {
    vi.mocked(fetchPublicTemplate).mockReturnValue(new Promise(() => {}));
    render(<PublicFillPage token="tok" />);
    const page = screen.getByRole("status", { name: "Opening your template" });
    expect(page.getAttribute("aria-busy")).toBe("true");
    expect(page.querySelector(".sp-pub__brand .ui-skeleton")).toBeTruthy();
  });

  it("heads the panel with the link's heading, and with the template's name without one", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ page: page({ heading: "Tell people you're going" }) }),
    );
    const { unmount } = render(<PublicFillPage token="tok" />);
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Tell people you're going",
    });
    expect(heading.classList.contains("t-title-page")).toBe(true);
    unmount();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok2" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Product launch" })).toBeTruthy();
  });

  it("draws no message and none of a link's stored colors: every link's page is the same", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({
        page: page({
          message: "Add your name and photo.",
          pageColor: "#0F172A",
          stageColor: "#1E293B",
          buttonColor: "#FDE68A",
        }),
      }),
    );
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { level: 1, name: "Product launch" });
    expect(screen.queryByText(/Add your name and photo/)).toBeNull();
    const root = document.querySelector(".sp-pub") as HTMLElement;
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(root.style.getPropertyValue("--action-primary")).toBe("");
    expect(document.documentElement.style.getPropertyValue("color-scheme")).toBe("");
  });

  it("previews the graphic in a post under the visitor's name, title and caption", async () => {
    const person: TemplateSchema = {
      ...TEMPLATE,
      fields: [
        field("name", { label: "Name", placeholder: "First and last name" }),
        field("role", { label: "Title and company", placeholder: "Title, Company" }),
        field("headshot", { type: "image", label: "Headshot", optional: true }),
      ],
      captionTemplate: "I'm going, {name}",
    };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: person }));
    render(<PublicFillPage token="tok" />);
    const post = (await screen.findByText("Your name")).closest("article") as HTMLElement;
    expect(within(post).getByText("Title, Company")).toBeTruthy();
    expect(within(post).getByTestId("graphic")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Name"), "Ada Lovelace");
    await userEvent.type(screen.getByLabelText("Title and company"), "Engineer, Acme");
    expect(within(post).getByText("Ada Lovelace")).toBeTruthy();
    expect(within(post).getByText("Engineer, Acme")).toBeTruthy();
    expect(within(post).getByText("I'm going, Ada Lovelace")).toBeTruthy();
  });

  it("reads who posted from the fields the look shows, a joined line as one", async () => {
    const person: TemplateSchema = {
      ...TEMPLATE,
      fields: [
        field("name", { label: "Name" }),
        // Hidden in the look the page opens on, so never asked for.
        field("job", { label: "Job title", placeholder: "Your job title" }),
        field("credit", {
          label: "Credit",
          entries: [
            { key: "title", label: "Title", placeholder: "Your title" },
            { key: "organization", label: "Organization", placeholder: "Your organization" },
          ],
        }),
      ],
      variants: [
        { id: "plain", name: "Plain", isDefault: true, overrides: { job: { hidden: true } } },
      ],
    };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: person }));
    render(<PublicFillPage token="tok" />);
    const post = (await screen.findByText("Your name")).closest("article") as HTMLElement;
    expect(screen.queryByLabelText("Job title")).toBeNull();
    expect(within(post).getByText("Your title, Your organization")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Title"), "Engineer");
    await userEvent.type(screen.getByLabelText("Organization"), "Acme");
    expect(within(post).getByText("Engineer, Acme")).toBeTruthy();
  });

  it("offers each look as a Style tile and switches to the one pressed", async () => {
    const looks: TemplateSchema = {
      ...TEMPLATE,
      variants: [
        { id: "light", name: "Light", isDefault: true },
        { id: "dark", name: "Dark" },
      ] as TemplateSchema["variants"],
    };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: looks }));
    render(<PublicFillPage token="tok" />);
    const style = await screen.findByRole("radiogroup", { name: "Style" });
    const light = within(style).getByRole("radio", { name: "Light" });
    const dark = within(style).getByRole("radio", { name: "Dark" });
    expect(light.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(dark);
    expect(dark.getAttribute("aria-checked")).toBe("true");
    expect(light.getAttribute("aria-checked")).toBe("false");
  });

  it("lets the visitor adjust a photo's crop after it is uploaded", async () => {
    const person: TemplateSchema = {
      ...TEMPLATE,
      fields: [field("headshot", { type: "image", label: "Headshot", optional: true })],
    };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: person }));
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("button", { name: /^Headshot: Add a headshot/ });
    expect(screen.queryByRole("button", { name: "Adjust crop" })).toBeNull();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, new File(["x"], "me.png", { type: "image/png" }));
    await userEvent.click(await screen.findByRole("button", { name: "Apply crop" }));
    expect(screen.queryByRole("dialog", { name: "Crop image" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Adjust crop" }));
    // It opens on the uncropped original, not on the crop already applied.
    const cropper = screen.getByRole("dialog", { name: "Crop image" });
    expect(cropper.getAttribute("data-src")).toBe("data:image/png;base64,ORIGINAL");
  });

  it("gives Caption one copy control, an icon button in its label row (D19 b)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    expect(screen.getByRole("button", { name: "Copy caption" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
  });
});

const SAVED = "Saved on this device";
const downloadButton = () => screen.getByRole("button", { name: "Download" });
const savedLine = () => document.querySelector(".sp-fill__saved") as HTMLElement;
