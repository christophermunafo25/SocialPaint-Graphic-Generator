// The public link page (D53): the details first and, once a file exists, the
// caption in their place, beside the live preview. It reads an Edge
// Function, so it cannot render on the local backend; this test stands in
// for the screenshot loop there.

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
// export answers as a test says, a finished download unless it says so, once
// the gate (when a test sets one) opens. It warns about whatever a test says
// it does, and counts how often it is mounted.
const exportGate = vi.hoisted(() => ({
  wait: null as Promise<void> | null,
  outcome: "downloaded" as "downloaded" | "shared" | "canceled" | "fails",
}));
const canvas = vi.hoisted(() => ({ warnings: [] as string[], mounts: 0 }));
vi.mock("../components/SchemaRenderer", () => ({
  SchemaRenderer: React.forwardRef(function Stub(
    { onWarnings }: { onWarnings?(warnings: string[]): void },
    ref,
  ) {
    React.useEffect(() => onWarnings?.(canvas.warnings), [onWarnings]);
    React.useEffect(() => void canvas.mounts++, []);
    React.useImperativeHandle(ref, () => ({
      exportPng: async () => {
        if (exportGate.wait) await exportGate.wait;
        if (exportGate.outcome === "fails") throw new Error("The canvas came out empty");
        return exportGate.outcome;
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
/** The same template with no caption, so its link has one step. */
const BARE: TemplateSchema = { ...TEMPLATE, captionTemplate: "" };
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
  vi.restoreAllMocks();
  exportGate.wait = null;
  exportGate.outcome = "downloaded";
  canvas.warnings = [];
  canvas.mounts = 0;
});

describe("PublicFillPage", () => {
  it("renders the form with every field at once and no header buttons", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Product launch" })).toBeTruthy();
    for (const name of ["Use AI to assist", "Bulk fill", "Public link"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    // The headline and the photo together, then Download. The caption and
    // Post to LinkedIn are the next step's.
    expect(screen.getByLabelText("Headline")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Photo: Drag or upload image" })).toBeTruthy();
    expect(downloadButton().closest("form")).toBeTruthy();
    expect(captionCard()).toBeNull();
    expect(screen.queryByRole("button", { name: "Post to LinkedIn" })).toBeNull();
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
    // No file was made, so it is still the form's step, and still enabled.
    expect(download.isConnected).toBe(true);
    expect(download.getAttribute("aria-disabled")).toBeNull();
    expect(captionCard()).toBeNull();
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
    // The form stays up until the file is made.
    expect(captionCard()).toBeNull();
    await act(async () => release());
    expect(captionCard()).toBeTruthy();
  });

  it("brings the caption in where the form was once a file exists, with Post to LinkedIn leading", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const details = await screen.findByRole("region", { name: "Details" });
    const preview = screen.getByRole("region", { name: "Live preview" });
    const caption = await toCaption();
    // The form is hidden and still there, with what the visitor put in it.
    expect(details.isConnected).toBe(true);
    expect(details.hidden).toBe(true);
    expect(details.nextElementSibling).toBe(caption);
    // The graphic stays beside both.
    expect(caption.parentElement?.contains(preview)).toBe(false);
    expect(caption.compareDocumentPosition(preview)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const buttons = within(caption).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual([
      "Copy caption",
      "Edit details",
      "Post to LinkedIn",
    ]);
    expect(buttons[1].getAttribute("data-kind")).toBe("neutral");
    expect(buttons[2].getAttribute("data-kind")).toBe("primary");
    // It opens LinkedIn, so it carries LinkedIn's own mark.
    expect(buttons[2].querySelector('[data-icon="linkedin"]')?.getAttribute("width")).toBe("16");
    expect(screen.queryByRole("button", { name: /^Download/ })).toBeNull();
  });

  it("opens the caption when the graphic went out through the share sheet", async () => {
    exportGate.outcome = "shared";
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await toCaption();
    expect(screen.getByText(/^Graphic shared\./)).toBeTruthy();
    expect(recordPublicDownload).toHaveBeenCalledTimes(1);
  });

  it("stays on the details when the share sheet is closed, and says nothing", async () => {
    exportGate.outcome = "canceled";
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = (await screen.findByLabelText("Headline")) as HTMLInputElement;
    await userEvent.type(headline, "Meet Acme Pro");
    await userEvent.click(downloadButton());
    await waitFor(() => expect(downloadButton().getAttribute("aria-busy")).toBeNull());
    expect(captionCard()).toBeNull();
    expect(headline.value).toBe("Meet Acme Pro");
    expect(document.querySelector(".ui-toast")).toBeNull();
    expect(recordPublicDownload).not.toHaveBeenCalled();
    // The button they pressed keeps the focus.
    expect(document.activeElement).toBe(downloadButton());
  });

  it("stays on the details when the export fails, and says what to do", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    exportGate.outcome = "fails";
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.click(downloadButton());
    expect(await screen.findByText(/^Couldn't export the graphic\. Try again\./)).toBeTruthy();
    expect(captionCard()).toBeNull();
    expect(recordPublicDownload).not.toHaveBeenCalled();
    // The next press can still open it.
    exportGate.outcome = "downloaded";
    await userEvent.click(downloadButton());
    expect(await screen.findByRole("region", { name: "Post caption" })).toBeTruthy();
  });

  it("moves the focus with the step: to the caption's title, then to the details", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await toCaption();
    const title = screen.getByRole("heading", { level: 2, name: "Post caption" });
    expect(document.activeElement).toBe(title);
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    const details = screen.getByRole("region", { name: "Details" });
    expect(document.activeElement).toBe(details);
    // Neither is a stop on the way through the page by keyboard.
    expect([title.tabIndex, details.tabIndex]).toEqual([-1, -1]);
  });

  it("brings the new card's top into view when the visitor was past it", async () => {
    const shown: Array<[string | null, unknown]> = [];
    let top = 120;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ top, bottom: top + 500, left: 0, right: 0, width: 0, height: 500 }) as DOMRect,
    );
    vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(function (
      this: HTMLElement,
      how,
    ) {
      shown.push([this.getAttribute("aria-label") ?? this.textContent!.slice(0, 12), how]);
    });
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    // In view already, so nothing moves.
    await toCaption();
    expect(shown).toEqual([]);
    // Scrolled past it, as a visitor on a phone is by the form's last field.
    top = -400;
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    await userEvent.click(downloadButton());
    await screen.findByRole("region", { name: "Post caption" });
    expect(shown).toEqual([
      ["Details", { block: "start" }],
      ["Post caption", { block: "start" }],
    ]);
  });

  it("brings the form back as it was, and keeps the visitor's own caption through another download", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const input = await screen.findByLabelText("Headline");
    const file = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(file, new File(["x"], "launch.png", { type: "image/png" }));
    await userEvent.click(await screen.findByRole("button", { name: "Apply crop" }));
    await toCaption();
    await userEvent.type(captionText(), " is out today");
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));

    expect(captionCard()).toBeNull();
    const details = screen.getByRole("region", { name: "Details" });
    expect((input as HTMLInputElement).value).toBe("Meet Acme Pro");
    // The photo, by its file's name, its crop and the original under it.
    expect(
      within(details).getByRole("button", { name: "Photo: launch.png. Replace" }),
    ).toBeTruthy();
    expect(details.querySelector("img")?.getAttribute("src")).toBe("data:image/png;base64,CROPPED");
    await userEvent.click(within(details).getByRole("button", { name: "Adjust crop" }));
    expect(screen.getByRole("dialog", { name: "Crop image" }).getAttribute("data-src")).toBe(
      "data:image/png;base64,ORIGINAL",
    );
    await userEvent.click(screen.getByRole("button", { name: "Apply crop" }));
    // Download leads again, alone.
    expect(downloadButton().getAttribute("data-kind")).toBe("primary");
    expect(screen.queryByRole("button", { name: "Post to LinkedIn" })).toBeNull();

    await userEvent.type(input, " Max");
    await userEvent.click(downloadButton());
    await screen.findByRole("region", { name: "Post caption" });
    expect(captionText().value).toBe("Meet Acme Pro is out today");
    expect(recordPublicDownload).toHaveBeenCalledTimes(2);
    // One graphic from start to finish: it never went away to come back.
    expect(canvas.mounts).toBe(1);
  });

  it("writes the caption from the form until the visitor writes their own", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const input = await screen.findByLabelText("Headline");
    await toCaption();
    expect(captionText().value).toBe("Meet Acme Pro");
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    await userEvent.type(input, " Max");
    await userEvent.click(downloadButton());
    await screen.findByRole("region", { name: "Post caption" });
    expect(captionText().value).toBe("Meet Acme Pro Max");
  });

  it("keeps to one step on a template with no caption, with Post to LinkedIn by Download once a file exists", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: BARE }));
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    expect(screen.queryByRole("button", { name: "Post to LinkedIn" })).toBeNull();
    const download = downloadButton();
    // Safari gives a pressed button's focus to whatever around it takes one,
    // so nothing on this page may.
    expect(download.closest("[tabindex]")).toBeNull();
    await userEvent.click(download);
    const again = await screen.findByRole("button", { name: "Download again" });
    const post = postButton();
    expect(again.getAttribute("data-kind")).toBe("neutral");
    expect(post.getAttribute("data-kind")).toBe("primary");
    expect(again.closest("form")).toBeTruthy();
    expect(post.closest("form")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit details" })).toBeNull();
    expect(captionCard()).toBeNull();
    // The person keeps their place.
    expect(document.activeElement).toBe(again);
  });

  it("takes a caption of only spaces for none", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...TEMPLATE, captionTemplate: " \n " } }),
    );
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.click(downloadButton());
    expect(await screen.findByRole("button", { name: "Download again" })).toBeTruthy();
    expect(captionCard()).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit details" })).toBeNull();
  });

  it("hands the focus to Download again where the browser took it from the pressed button", async () => {
    let release!: () => void;
    exportGate.wait = new Promise<void>((resolve) => (release = resolve));
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: BARE }));
    render(<PublicFillPage token="tok" />);
    await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
    await userEvent.click(downloadButton());
    // Safari leaves a pressed button without focus.
    screen.getByRole("button", { name: /Generating/ }).blur();
    await act(async () => release());
    const again = await screen.findByRole("button", { name: "Download again" });
    expect(document.activeElement).toBe(again);
  });

  it("offers Download again in the second step of a link with nothing to edit", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...TEMPLATE, fields: [] } }),
    );
    render(<PublicFillPage token="tok" />);
    await userEvent.click(await screen.findByRole("button", { name: "Download" }));
    const caption = await screen.findByRole("region", { name: "Post caption" });
    expect(screen.queryByRole("button", { name: "Edit details" })).toBeNull();
    const again = within(caption).getByRole("button", { name: "Download again" });
    expect(again.getAttribute("data-kind")).toBe("neutral");
    await userEvent.click(again);
    await waitFor(() => expect(recordPublicDownload).toHaveBeenCalledTimes(2));
    expect(captionCard()).toBe(caption);
  });

  it("goes back to a choice of variation where that is all there is to edit", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...TEMPLATE, fields: [], variants: LOOKS } }),
    );
    render(<PublicFillPage token="tok" />);
    await userEvent.click(await screen.findByRole("radio", { name: "Variation 2" }));
    await userEvent.click(downloadButton());
    await userEvent.click(await screen.findByRole("button", { name: "Edit details" }));
    expect(screen.getByRole("radio", { name: "Variation 2" }).getAttribute("aria-checked")).toBe(
      "true",
    );
  });

  it("keeps the step's buttons in the Action bar under 1024, named for the step, and none on the cards", async () => {
    narrowWindow();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = await screen.findByLabelText("Headline");
    // No dragging onto a phone.
    expect(screen.getByRole("button", { name: "Photo: Upload image" })).toBeTruthy();
    const bar = (name: string) =>
      within(screen.getByRole("region", { name }))
        .getAllByRole("button")
        .map((b) => b.textContent);
    expect(bar("Download")).toEqual(["Download"]);
    expect(screen.getAllByRole("button", { name: "Download" })).toHaveLength(1);
    await userEvent.type(headline, "Meet Acme Pro");
    // The status line stays with the form it is about.
    expect(savedLine().closest("form")).toBeTruthy();
    await userEvent.click(downloadButton());
    const caption = await screen.findByRole("region", { name: "Post caption" });
    expect(bar("Post")).toEqual(["Edit details", "Post to LinkedIn"]);
    expect(screen.queryByRole("region", { name: "Download" })).toBeNull();
    expect(within(caption).getAllByRole("button")).toHaveLength(1); // Copy caption
    expect(document.activeElement?.textContent).toBe("Post caption");
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    expect(bar("Download")).toEqual(["Download"]);
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Details" }));
  });

  it("draws no empty form card under 1024, where Download is not on it", async () => {
    narrowWindow();
    const details = () => screen.queryByRole("region", { name: "Details" });
    const bare: TemplateSchema = { ...TEMPLATE, fields: [] };
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: bare }));
    const { unmount } = render(<PublicFillPage token="tok" />);
    await screen.findByRole("heading", { level: 1, name: "Product launch" });
    expect(details()).toBeNull();
    // Its caption still comes in, and takes the focus.
    await userEvent.click(downloadButton());
    await screen.findByRole("region", { name: "Post caption" });
    expect(document.activeElement?.textContent).toBe("Post caption");
    unmount();
    // A choice of variation is still something to do.
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...bare, variants: LOOKS } }),
    );
    render(<PublicFillPage token="tok2" />);
    await screen.findByRole("heading", { level: 1, name: "Product launch" });
    expect(within(details()!).getByRole("radiogroup", { name: "Variation" })).toBeTruthy();
  });

  it("opens LinkedIn with the caption as the visitor left it, and says what is left to do", async () => {
    const { open, copied } = handoff();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await toCaption();
    await userEvent.type(captionText(), " today");
    await userEvent.click(postButton());
    expect(open.mock.calls).toEqual([[linkedInComposerUrl("Meet Acme Pro today"), "_blank"]]);
    expect(copied).toEqual(["Meet Acme Pro today"]);
    expect(
      await screen.findByText(
        /^LinkedIn is open in a new tab\. .* Attach the graphic from your downloads\.$/,
      ),
    ).toBeTruthy();
    // The caption stays up, to be copied again if it didn't carry across.
    expect(captionText().value).toBe("Meet Acme Pro today");
  });

  it("says so when the browser blocked LinkedIn's tab", async () => {
    handoff({ blocksTabs: true });
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await toCaption();
    await userEvent.click(postButton());
    expect(await screen.findByText(/^Your browser blocked the new tab\./)).toBeTruthy();
    expect(screen.queryByText(/LinkedIn is open/)).toBeNull();
  });

  it("opens nothing while a required field is empty, and takes the visitor to it", async () => {
    const { open } = handoff();
    // In one step the form is still there to be emptied after a download.
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: BARE }));
    render(<PublicFillPage token="tok" />);
    const headline = await screen.findByLabelText("Headline");
    await userEvent.type(headline, "Meet Acme Pro");
    await userEvent.click(downloadButton());
    await screen.findByRole("button", { name: "Download again" });
    await userEvent.clear(headline);
    await userEvent.click(postButton());
    expect(open).not.toHaveBeenCalled();
    expect(headline.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(headline);
  });

  it("gives the form back from the caption when a required field was emptied while the file was being made", async () => {
    const { open } = handoff();
    let release!: () => void;
    exportGate.wait = new Promise<void>((resolve) => (release = resolve));
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const headline = await screen.findByLabelText("Headline");
    await userEvent.type(headline, "Meet Acme Pro");
    await userEvent.click(downloadButton());
    await userEvent.clear(headline);
    await act(async () => release());
    expect(captionCard()).toBeTruthy();
    // The field isn't on the page, so a press that only marked it would look
    // like a press that did nothing.
    await userEvent.click(postButton());
    expect(open).not.toHaveBeenCalled();
    expect(recordPublicShare).not.toHaveBeenCalled();
    expect(captionCard()).toBeNull();
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    expect(headline.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(headline);
    // Filled in again, the way on is the same as the first time.
    exportGate.wait = null;
    await userEvent.type(headline, "Meet Acme Max");
    await userEvent.click(downloadButton());
    await screen.findByRole("region", { name: "Post caption" });
    await userEvent.click(postButton());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("counts every post, each after the download it follows", async () => {
    handoff();
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await toCaption();
    expect(recordPublicDownload).toHaveBeenCalledTimes(1);
    expect(recordPublicShare).not.toHaveBeenCalled();
    await userEvent.click(postButton());
    expect(recordPublicShare).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordPublicDownload).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(recordPublicShare).mock.invocationCallOrder[0],
    );
    await userEvent.click(postButton());
    expect(recordPublicShare).toHaveBeenCalledTimes(2);
    // Another file is another download, and no post until they post it.
    await userEvent.click(screen.getByRole("button", { name: "Edit details" }));
    await userEvent.click(downloadButton());
    await screen.findByRole("region", { name: "Post caption" });
    expect(recordPublicDownload).toHaveBeenCalledTimes(2);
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
      vi.mocked(fetchPublicTemplate).mockResolvedValue(payload({ template: BARE }));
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
    // A restored draft is already kept here.
    expect(screen.getByText(SAVED)).toBeTruthy();
    // The caption is written from it.
    await userEvent.click(downloadButton());
    await screen.findByRole("region", { name: "Post caption" });
    expect(captionText().value).toBe("Meet Acme Pro");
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
    await userEvent.click(await screen.findByRole("button", { name: "Edit details" }));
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

  it("reads the same for any graphic: only the button that opens LinkedIn names it (D50)", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ workspace: { name: "Acme Studios", logo: null } }),
    );
    render(<PublicFillPage token="tok" />);
    const heading = await screen.findByRole("heading", { level: 1, name: "Product launch" });
    // The form follows the heading, with no words about how it works.
    expect(heading.closest("header")?.nextElementSibling).toBe(
      screen.getByRole("region", { name: "Details" }),
    );
    expect(heading.nextElementSibling).toBeNull();
    const words = () => document.querySelector(".sp-pub")?.textContent ?? "";
    expect(words()).not.toMatch(/speaker|attend|event|your details|reshare|LinkedIn/i);
    await toCaption();
    expect(words()).not.toMatch(/speaker|attend|event|your details|reshare/i);
    expect(words().match(/LinkedIn/g)).toHaveLength(1);
    expect(postButton()).toBeTruthy();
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

  it("previews the graphic at the size it downloads at, in both steps", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    const preview = await screen.findByRole("region", { name: "Live preview" });
    expect(within(preview).getByText("1080 × 1350 px")).toBeTruthy();
    const graphic = within(preview).getByTestId("graphic");
    await toCaption();
    expect(screen.getByRole("region", { name: "Live preview" })).toBe(preview);
    expect(within(preview).getByTestId("graphic")).toBe(graphic);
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
    vi.mocked(fetchPublicTemplate).mockResolvedValue(
      payload({ template: { ...TEMPLATE, variants: LOOKS } }),
    );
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
    const zone = await screen.findByRole("button", { name: "Headshot: Drag or upload image" });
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
    await toCaption();
    const copy = screen.getByRole("button", { name: "Copy caption" });
    expect(copy.closest("header")?.querySelector("h2")?.textContent).toBe("Post caption");
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
  });

  it("says Copied only when the caption was", async () => {
    vi.mocked(fetchPublicTemplate).mockResolvedValue(payload());
    render(<PublicFillPage token="tok" />);
    await toCaption();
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
const LOOKS = [
  { id: "light", name: "Light", isDefault: true },
  { id: "dark", name: "Dark" },
] as TemplateSchema["variants"];
const downloadButton = () => screen.getByRole("button", { name: "Download" });
const postButton = () => screen.getByRole("button", { name: "Post to LinkedIn" });
const captionCard = () => screen.queryByRole("region", { name: "Post caption" });
const captionText = () =>
  screen.getByRole("textbox", { name: "Post caption" }) as HTMLTextAreaElement;
const savedLine = () => document.querySelector(".sp-fill__saved") as HTMLElement;
/** Fills the headline in and downloads, which opens the caption. */
async function toCaption(): Promise<HTMLElement> {
  await userEvent.type(await screen.findByLabelText("Headline"), "Meet Acme Pro");
  await userEvent.click(downloadButton());
  return screen.findByRole("region", { name: "Post caption" });
}
