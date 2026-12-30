// The public link page (D48, D52): the heading, How it works, the form and
// the caption beside the live preview. It reads an Edge Function, so it
// cannot render on the local backend; this test stands in for the
// screenshot loop there.

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BrandKit, TemplateField, TemplateSchema } from "@/lib/types";
import type { PublicPage, PublicTemplate } from "@/lib/publicLink/client";
import { loadDraft, saveDraft } from "@/lib/publicLink/draft";
import { linkedInComposerUrl } from "@/lib/share/linkedin";

vi.mock("@/lib/publicLink/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/publicLink/client")>()),
  fetchPublicTemplate: vi.fn(),
  recordPublicDownload: vi.fn(),
  recordPublicShare: vi.fn(),
}));
// The canvas itself is the renderer's business, and happy-dom has none. Its
// export answers as a finished download would, once the gate (when a test
// sets one) opens, and it warns about whatever a test says it does.
const exportGate = vi.hoisted(() => ({ wait: null as Promise<void> | null }));
const canvas = vi.hoisted(() => ({ warnings: [] as string[] }));
vi.mock("../components/SchemaRenderer", () => ({
  SchemaRenderer: React.forwardRef(function Stub(
    { onWarnings }: { onWarnings?(warnings: string[]): void },
    ref,
  ) {
    React.useEffect(() => onWarnings?.(canvas.warnings), [onWarnings]);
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

const { fetchPublicTemplate, PublicLinkError, recordPublicDownload, recordPublicShare } =
  await import("@/lib/publicLink/client");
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
/** A window under 1024, a phone's or a tablet's. */
function narrowWindow() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(max-width: 1023.98px)",
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}
/** Stands in for the browser's half of Post to LinkedIn: the new tab, which
 * it may block, and the clipboard, which may refuse. */
function handoff({ blocksTabs = false, refusesCopies = false } = {}) {
  const open = vi.fn(() => (blocksTabs ? null : ({ opener: window } as unknown as Window)));
  vi.stubGlobal("open", open);
  const copied: string[] = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (text: string) => {
        if (refusesCopies) throw new Error("NotAllowedError");
        copied.push(text);
      },
    },
  });
  return { open, copied };
}
beforeEach(() => {
  const storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
});
afterEach(() => {
  vi.mocked(fetchPublicTemplate).mockReset();
  vi.mocked(recordPublicDownload).mockClear();
  vi.mocked(recordPublicShare).mockClear();
  vi.unstubAllGlobals();
  exportGate.wait = null;
  canvas.warnings = [];
});

describe("PublicFillPage", () => {
  it("renders the form with every field at once and no header buttons", async () => {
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
    // Safari leaves a pressed button without focus: it comes back here.
    busy.blur();
    await act(async () => release());
    const again = await screen.findByRole("button", { name: "Download again" });
    expect(document.activeElement).toBe(again);
  });

  it("hands the lead from Download to Post to LinkedIn once a file exists", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    // Download closes the form's card; Post to LinkedIn sits on the
    // caption's, neutral while there is no file to attach.
    const post = screen.getByRole("button", { name: "Post to LinkedIn" });
    expect(post.getAttribute("data-kind")).toBe("neutral");
    expect(captionCard()?.contains(post)).toBe(true);
    const download = downloadButton();
    expect(download.closest("form")).toBeTruthy();
    await userEvent.click(download);
    const again = await screen.findByRole("button", { name: "Download again" });
    expect(again.getAttribute("data-kind")).toBe("neutral");
    expect(post.getAttribute("data-kind")).toBe("primary");
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Post to LinkedIn" })).toHaveLength(1);
    // The person keeps their place.
    expect(document.activeElement).toBe(again);
  });

  it("puts Post to LinkedIn by Download on a template with no caption, once a file exists", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...TEMPLATE, captionTemplate: "" } }),
    );
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    expect(captionCard()).toBeNull();
    // How it works promises no caption either.
    const how = screen.getByRole("region", { name: "How it works" });
    expect(within(how).getAllByRole("listitem")).toHaveLength(3);
    expect(how.textContent).not.toMatch(/caption/i);
    expect(screen.queryByRole("button", { name: "Post to LinkedIn" })).toBeNull();
    await userEvent.click(downloadButton());
    const post = await screen.findByRole("button", { name: "Post to LinkedIn" });
    expect(post.getAttribute("data-kind")).toBe("primary");
    expect(post.closest("form")).toBeTruthy();
  });

  it("keeps its buttons in the Action bar under 1024, and none on the cards", async () => {
    narrowWindow();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    expect(downloadButton().closest(".sp-action-bar")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Post to LinkedIn" })).toBeNull();
    // The status line stays with the form it is about.
    expect(savedLine().closest("form")).toBeTruthy();
    await userEvent.click(downloadButton());
    const post = await screen.findByRole("button", { name: "Post to LinkedIn" });
    expect(post.closest(".sp-action-bar")).toBeTruthy();
  });

  it("draws no empty form card under 1024, where Download is not on it", async () => {
    narrowWindow();
    const details = () => screen.queryByRole("region", { name: "Details" });
    const bare: TemplateSchema = { ...TEMPLATE, fields: [] };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: bare }));
    const { unmount } = render(<PublicFillPage token="tok" />);
    await screen.findByRole("region", { name: "How it works" });
    expect(details()).toBeNull();
    expect(downloadButton()).toBeTruthy();
    unmount();
    // A choice of variation is still something to do.
    const looks = [
      { id: "light", name: "Light", isDefault: true },
      { id: "dark", name: "Dark" },
    ] as TemplateSchema["variants"];
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...bare, variants: looks } }),
    );
    render(<PublicFillPage token="tok2" />);
    await screen.findByRole("region", { name: "How it works" });
    expect(within(details()!).getByRole("radiogroup", { name: "Variation" })).toBeTruthy();
  });

  it("opens LinkedIn with the caption as the visitor left it, and says what is left to do", async () => {
    const { open, copied } = handoff();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.type(screen.getByRole("textbox", { name: "Caption" }), " today");
    await userEvent.click(postButton());
    expect(open.mock.calls).toEqual([[linkedInComposerUrl("Meet Acme Pro today"), "_blank"]]);
    expect(copied).toEqual(["Meet Acme Pro today"]);
    // There is no file to attach yet, so it asks for one.
    expect(
      await screen.findByText(/^LinkedIn is open in a new tab\. .* Download your graphic, /),
    ).toBeTruthy();
    await userEvent.click(downloadButton());
    await screen.findByRole("button", { name: "Download again" });
    await userEvent.click(postButton());
    expect(
      await screen.findByText(
        /^LinkedIn is open in a new tab\. .* Attach the graphic from your downloads\.$/,
      ),
    ).toBeTruthy();
  });

  it("says so when the browser blocked LinkedIn's tab", async () => {
    handoff({ blocksTabs: true });
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.click(postButton());
    expect(await screen.findByText(/^Your browser blocked the new tab\./)).toBeTruthy();
    expect(screen.queryByText(/LinkedIn is open/)).toBeNull();
  });

  it("opens nothing while a required field is empty, and takes the visitor to it", async () => {
    const { open } = handoff();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = await screen.findByLabelText("Headline");
    await userEvent.click(postButton());
    expect(open).not.toHaveBeenCalled();
    expect(headline.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(headline);
  });

  it("counts a post once there is a file to take to LinkedIn", async () => {
    handoff();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.click(postButton());
    await screen.findByText(/^LinkedIn is open/);
    expect(recordPublicShare).not.toHaveBeenCalled();
    // The download makes that click a share, after the export it follows.
    await userEvent.click(downloadButton());
    const again = await screen.findByRole("button", { name: "Download again" });
    expect(recordPublicShare).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordPublicDownload).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(recordPublicShare).mock.invocationCallOrder[0],
    );
    await userEvent.click(again);
    await vi.waitFor(() => expect(recordPublicDownload).toHaveBeenCalledTimes(2));
    expect(recordPublicShare).toHaveBeenCalledTimes(1);
    await userEvent.click(postButton());
    expect(recordPublicShare).toHaveBeenCalledTimes(2);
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
      const el = screen
        .queryByText("Graphic downloaded. It's in your downloads folder.")
        ?.closest(".ui-toast");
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
    const caption = screen.getByRole("textbox", { name: "Caption" }) as HTMLTextAreaElement;
    expect(caption.value).toBe("Meet Acme Pro");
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
    expect(loadDraft("tok", TEMPLATE.fields)).toBeNull();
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

  it("says whose page it is: the workspace's logo, over the heading (D19 c)", async () => {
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

  it("draws no brand row and nobody to tag when the link's answer has no workspace", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { level: 1, name: "Product launch" });
    expect(document.querySelector(".sp-pub__brand")).toBeNull();
    expect(screen.queryByText(/^Tag /)).toBeNull();
  });

  it("draws the page's bones while the link opens", () => {
    vi.mocked(fetchPublicTemplate).mockReturnValue(new Promise(() => {}));
    render(<PublicFillPage token="tok" />);
    const page = screen.getByRole("status", { name: "Opening your template" });
    expect(page.getAttribute("aria-busy")).toBe("true");
    expect(page.querySelector(".sp-pub__brand .ui-skeleton")).toBeTruthy();
  });

  it("heads the page with the link's heading, and with the template's name without one", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ page: page({ heading: "Tell people you're going" }) }),
    );
    const { unmount } = render(<PublicFillPage token="tok" />);
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Tell people you're going",
    });
    expect(heading.classList.contains("t-title-display")).toBe(true);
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

  it("names the browser tab after the page's heading, and gives the tab back (D51)", async () => {
    document.title = "SocialPaint";
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    const { unmount } = render(<PublicFillPage token="tok" />);
    // There is no graphic to name it after while the link opens.
    expect(document.title).toBe("SocialPaint");
    await waitFor(() => expect(document.title).toBe("Product launch"));
    unmount();
    expect(document.title).toBe("SocialPaint");
    // A link with a heading of its own goes by that, as its page does.
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ page: page({ heading: "Tell people you're going" }) }),
    );
    const { unmount: leave } = render(<PublicFillPage token="tok2" />);
    await waitFor(() => expect(document.title).toBe("Tell people you're going"));
    leave();
    vi.mocked(fetchPublicTemplate).mockRejectedValue(new PublicLinkError("unavailable"));
    render(<PublicFillPage token="tok3" />);
    await screen.findByRole("heading", { name: "This link isn't working anymore." });
    expect(document.title).toBe("SocialPaint");
  });

  it("lists how it works in three steps, whatever the link asks for (D52)", async () => {
    const bare: TemplateSchema = { ...TEMPLATE, captionTemplate: "" };
    for (const link of [payload(), payload({ allowUploads: false }), payload({ template: bare })]) {
      vi.mocked(fetchPublicTemplate).mockResolvedValue(link);
      const { unmount } = render(<PublicFillPage token="tok" />);
      const how = await screen.findByRole("region", { name: "How it works" });
      const titles = within(how)
        .getAllByRole("listitem")
        .map((li) => li.querySelector(".sp-pub__steptitle")?.textContent);
      expect(titles).toEqual(["Fill in details", "Download your graphic", "Post to socials"]);
      unmount();
    }
  });

  it("puts the caption under the details, and the graphic beside them both (D52)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const details = await screen.findByRole("region", { name: "Details" });
    const caption = captionCard()!;
    expect(details.nextElementSibling).toBe(caption);
    const preview = screen.getByRole("region", { name: "Live preview" });
    expect(caption.parentElement?.contains(preview)).toBe(false);
    expect(caption.compareDocumentPosition(preview)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("reads the same for any graphic: only the button that opens LinkedIn names it (D50)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ workspace: { name: "Acme Studios", logo: null } }),
    );
    render(<PublicFillPage token="tok" />);
    expect(await screen.findByText("Fill in the form, then download your graphic.")).toBeTruthy();
    const words = document.querySelector(".sp-pub")?.textContent ?? "";
    expect(words).not.toMatch(/speaker|attend|event|your details|reshare/i);
    expect(words.match(/LinkedIn/g)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Post to LinkedIn" })).toBeTruthy();
  });

  it("says why a link might not open without guessing what it was for", async () => {
    vi.mocked(fetchPublicTemplate).mockRejectedValue(new PublicLinkError("unavailable"));
    render(<PublicFillPage token="tok" />);
    expect(
      await screen.findByRole("heading", { name: "This link isn't working anymore." }),
    ).toBeTruthy();
    expect(screen.getByText(/^Links can expire or get switched off\. /)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("asks nobody to fill in a form that has nothing to fill", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...TEMPLATE, fields: [] } }),
    );
    render(<PublicFillPage token="tok" />);
    expect(await screen.findByText("Your graphic is ready to download.")).toBeTruthy();
    expect(screen.queryByText(/Fill in/)).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "How it works" })).getAllByRole("listitem"),
    ).toHaveLength(2);
    expect(downloadButton()).toBeTruthy();
  });

  it("previews the graphic at the size it downloads at, and writes its caption from the form", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const preview = await screen.findByRole("region", { name: "Live preview" });
    expect(within(preview).getByText("1080 × 1350 px")).toBeTruthy();
    expect(within(preview).getByTestId("graphic")).toBeTruthy();
    // The caption follows the form until the visitor writes their own.
    const caption = screen.getByRole("textbox", { name: "Caption" }) as HTMLTextAreaElement;
    await userEvent.type(screen.getByLabelText("Headline"), "Meet Acme Pro");
    expect(caption.value).toBe("Meet Acme Pro");
    await userEvent.type(caption, " today");
    await userEvent.type(screen.getByLabelText("Headline"), " Max");
    expect(caption.value).toBe("Meet Acme Pro today");
  });

  it("asks for the fields the variation shows, a joined line's entries side by side", async () => {
    const person: TemplateSchema = {
      ...TEMPLATE,
      fields: [
        field("name", { label: "Name" }),
        // Hidden in the variation the page opens on, so never asked for.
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
    const span = (label: string) =>
      screen.getByLabelText(label).closest(".sp-pub__field")?.getAttribute("data-span");
    expect(await screen.findByLabelText("Name")).toBeTruthy();
    expect(screen.queryByLabelText("Job title")).toBeNull();
    expect([span("Name"), span("Title"), span("Organization")]).toEqual(["full", "half", "half"]);
  });

  it("offers each variation as a numbered tile and switches to the one pressed (D27)", async () => {
    const looks: TemplateSchema = {
      ...TEMPLATE,
      variants: [
        { id: "light", name: "Light", isDefault: true },
        { id: "dark", name: "Dark" },
      ] as TemplateSchema["variants"],
    };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: looks }));
    render(<PublicFillPage token="tok" />);
    const picker = await screen.findByRole("radiogroup", { name: "Variation" });
    const first = within(picker).getByRole("radio", { name: "Variation 1" });
    const second = within(picker).getByRole("radio", { name: "Variation 2" });
    expect(first.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(second);
    expect(second.getAttribute("aria-checked")).toBe("true");
    expect(first.getAttribute("aria-checked")).toBe("false");
  });

  it("lets the visitor adjust a photo's crop after it is uploaded", async () => {
    const person: TemplateSchema = {
      ...TEMPLATE,
      fields: [field("headshot", { type: "image", label: "Headshot", optional: true })],
    };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: person }));
    render(<PublicFillPage token="tok" />);
    const zone = await screen.findByRole("button", { name: /^Headshot: Add a headshot/ });
    // On this page the photo field is the large drop zone.
    expect(zone.getAttribute("data-size")).toBe("lg");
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

  it("gives Caption one copy control, on its title's row (D19 b)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    const copy = screen.getByRole("button", { name: "Copy caption" });
    expect(copy.closest("header")?.querySelector("h2")?.textContent).toBe("Caption");
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
  });

  it("says Copied only when the caption was", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    handoff({ refusesCopies: true });
    await userEvent.click(screen.getByRole("button", { name: "Copy caption" }));
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
    const { copied } = handoff();
    await userEvent.click(screen.getByRole("button", { name: "Copy caption" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
    expect(copied).toEqual(["Meet Acme Pro"]);
  });

  it("says under the graphic when the text can't fit it", async () => {
    canvas.warnings = ['"Headline": the text does not fit.'];
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const preview = await screen.findByRole("region", { name: "Live preview" });
    expect(within(preview).getByRole("status").textContent).toBe(canvas.warnings[0]);
  });
});

const SAVED = "Saved on this device";
const downloadButton = () => screen.getByRole("button", { name: "Download" });
const postButton = () => screen.getByRole("button", { name: "Post to LinkedIn" });
const captionCard = () => screen.queryByRole("region", { name: "Caption" });
const savedLine = () => document.querySelector(".sp-fill__saved") as HTMLElement;
