import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import { BrandProvider } from "@/lib/brand/BrandContext";
import { SIZE_CATALOG } from "@/lib/templates/platforms";
import type { Company, TemplateField, TemplateSchema } from "@/lib/types";
import { ChromeProvider } from "../layout/ChromeContext";
import { builderPageKey, RouterProvider, useRouter, type Route } from "../../router";
import { TemplateBuilder } from "./TemplateBuilder";

// The editor whole, against the real router and the page's own history,
// with the stores standing in: how it leaves, what it saves on the way, and
// what it asks.

const stores = vi.hoisted(() => ({
  templates: {
    get: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
    duplicate: vi.fn(),
    uploadBackground: vi.fn(),
  },
  companies: { listCanvasSizes: vi.fn() },
  publicLinks: { isAvailable: vi.fn(() => false) },
  designImport: { isConfigured: vi.fn(() => false) },
  brandKits: { getActive: vi.fn() },
  brandAssets: { list: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));

const T0 = "2026-12-01T10:00:00.000Z";
const headline = {
  id: "f1",
  fieldKey: "headline",
  label: "Headline",
  type: "text",
  x: 100,
  y: 100,
  width: 600,
  height: 120,
} as TemplateField;
const draftTemplate: TemplateSchema = {
  id: "t1",
  companyId: "c1",
  name: "Spring sale",
  description: "",
  category: "Promotions",
  tags: [],
  status: "draft",
  canvasWidth: 1080,
  canvasHeight: 1080,
  backgroundUrl: "",
  fields: [headline],
  variants: [],
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
};

let go: (to: Route, opts?: { replace?: boolean }) => void;

function Pages() {
  const { route, navigate } = useRouter();
  go = navigate;
  if (route.name === "builder") {
    return <TemplateBuilder key={builderPageKey(route)} templateId={route.templateId} />;
  }
  return <span data-testid="page">{route.name}</span>;
}

/** The app, on the address and history entry the page has now. */
function renderApp() {
  render(
    <AuthContext.Provider
      value={{ company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState}
    >
      <RouterProvider>
        <BrandProvider>
          <ChromeProvider>
            <Pages />
          </ChromeProvider>
        </BrandProvider>
      </RouterProvider>
    </AuthContext.Provider>,
  );
}

/** The template's hub, then its editor, loaded. */
async function openEditor(route: Route = { name: "builder", templateId: "t1" }) {
  window.history.pushState(null, "", "/template-builder/t1/overview");
  renderApp();
  act(() => go(route));
  await screen.findByRole("list", { name: "Layers" });
}

/** The browser's Back, once its popstate has run. */
const browserBack = () =>
  act(async () => {
    window.history.back();
    await new Promise((r) => setTimeout(r, 30));
  });

const page = () => screen.queryByTestId("page")?.textContent ?? "builder";

/** Select the headline and move it one to the right, as the arrow key does. */
function nudge() {
  const layers = screen.getByRole("list", { name: "Layers" });
  fireEvent.click(within(layers).getByRole("button", { name: "Headline" }));
  fireEvent.keyDown(document.body, { key: "ArrowRight" });
}

const undo = () => fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
const backArrow = () => screen.getByRole("button", { name: "Back to the template" });

/** A save that lands when the test says so. */
function held() {
  let land!: () => void;
  const promise = new Promise<void>((resolve) => (land = resolve));
  return { promise, land: () => act(async () => land()) };
}

/** Fake timers from here on: the autosave and the wait on leaving. */
const fakeTime = () => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const sentX = (call: number) =>
  (stores.templates.update.mock.calls[call][1] as TemplateSchema).fields[0].x;

beforeEach(() => {
  vi.clearAllMocks();
  stores.templates.get.mockResolvedValue(draftTemplate);
  stores.templates.update.mockImplementation(async (id: string, input: TemplateSchema) => ({
    ...draftTemplate,
    ...input,
    id,
  }));
  stores.companies.listCanvasSizes.mockResolvedValue(SIZE_CATALOG);
  stores.brandKits.getActive.mockResolvedValue(null);
  stores.brandAssets.list.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Leaving the template editor", () => {
  it("saves a draft's last change, then goes back to its hub", async () => {
    await openEditor();
    nudge();
    fireEvent.click(backArrow());
    await waitFor(() => expect(page()).toBe("templateHub"));
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
    expect(sentX(0)).toBe(101);
  });

  it("asks when its save hasn't landed, and Discard stops the save waiting behind it", async () => {
    await openEditor();
    fakeTime();
    const autosave = held();
    stores.templates.update.mockImplementationOnce(async (id: string, input: TemplateSchema) => {
      await autosave.promise;
      return { ...draftTemplate, ...input, id };
    });
    nudge();
    await pass(2000);
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
    nudge();
    fireEvent.click(backArrow());
    await pass(6000);
    expect(screen.getByText("Your latest changes haven't been saved.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(page()).toBe("templateHub");
    await autosave.land();
    await pass(5000);
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
  });

  it("finishes leaving when the save it waited on lands while it asks", async () => {
    await openEditor();
    fakeTime();
    const autosave = held();
    stores.templates.update.mockImplementationOnce(async (id: string, input: TemplateSchema) => {
      await autosave.promise;
      return { ...draftTemplate, ...input, id };
    });
    nudge();
    await pass(2000);
    nudge();
    fireEvent.click(backArrow());
    await pass(6000);
    expect(screen.getByText("Your latest changes haven't been saved.")).toBeTruthy();
    await autosave.land();
    await pass(0);
    expect(page()).toBe("templateHub");
    expect(stores.templates.update).toHaveBeenCalledTimes(2);
    expect(sentX(1)).toBe(102);
  });

  it("saves an undo made while a save was out, rather than what that save sent", async () => {
    await openEditor();
    fakeTime();
    const autosave = held();
    stores.templates.update.mockImplementationOnce(async (id: string, input: TemplateSchema) => {
      await autosave.promise;
      return { ...draftTemplate, ...input, id };
    });
    nudge();
    await pass(2000);
    expect(sentX(0)).toBe(101);
    undo();
    fireEvent.click(backArrow());
    await autosave.land();
    await pass(0);
    expect(page()).toBe("templateHub");
    expect(stores.templates.update).toHaveBeenCalledTimes(2);
    expect(sentX(1)).toBe(100);
  });

  it("asks before a published template's changes go, on Back too, and Discard saves nothing", async () => {
    stores.templates.get.mockResolvedValue({ ...draftTemplate, status: "published" });
    await openEditor();
    nudge();
    await browserBack();
    expect(page()).toBe("builder");
    expect(
      screen.getByText("The changes you made to this template haven't been published."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(page()).toBe("templateHub"));
    expect(stores.templates.update).not.toHaveBeenCalled();
  });

  it("asks on Back after a reload of a template first saved from New template", async () => {
    // Its first save marked the entry (savedInPlace), and the mark outlives
    // the reload, so Back lands on an entry that carries it.
    stores.templates.get.mockResolvedValue({ ...draftTemplate, status: "published" });
    window.history.pushState(null, "", "/template-builder/t1/overview");
    window.history.pushState({ savedInPlace: true }, "", "/template-builder/t1");
    renderApp();
    await screen.findByRole("list", { name: "Layers" });
    nudge();
    await browserBack();
    expect(
      screen.getByText("The changes you made to this template haven't been published."),
    ).toBeTruthy();
    // The same editor asking, not a new one loading the template again.
    expect(stores.templates.get).toHaveBeenCalledTimes(1);
  });

  it("makes no version once the editor has gone while it saved", async () => {
    stores.templates.get.mockResolvedValue({
      ...draftTemplate,
      // A background image, so a different shape becomes a version.
      backgroundUrl:
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    });
    await openEditor();
    const saving = held();
    stores.templates.update.mockImplementationOnce(async (id: string, input: TemplateSchema) => {
      await saving.promise;
      return { ...draftTemplate, ...input, id };
    });
    fireEvent.click(screen.getAllByRole("button", { name: /1080 × 1080/ })[0]);
    const version = screen
      .getAllByRole("button")
      .find((b) => b.textContent?.includes("new version"));
    fireEvent.click(version!);
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
    await browserBack();
    expect(page()).toBe("templateHub");
    await saving.land();
    await act(async () => {});
    expect(stores.templates.duplicate).not.toHaveBeenCalled();
    expect(page()).toBe("templateHub");
  });
});

describe("Saving in the template editor", () => {
  it("keeps a change made while Publish was out as unsaved", async () => {
    await openEditor();
    const publishing = held();
    stores.templates.update.mockImplementationOnce(async (id: string, input: TemplateSchema) => {
      await publishing.promise;
      return { ...draftTemplate, ...input, id };
    });
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    const dialog = await screen.findByRole("dialog", { name: "Publish template" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Publish" }));
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Spring sale two" },
    });
    await publishing.land();
    expect(await screen.findByRole("dialog", { name: "Template published" })).toBeTruthy();
    expect((stores.templates.update.mock.calls[0][1] as TemplateSchema).name).toBe("Spring sale");
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
  });

  it("clears a failed save on Try again once an undo has gone back to what's saved", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await openEditor();
    fakeTime();
    stores.templates.update.mockRejectedValueOnce(new Error("offline"));
    nudge();
    await pass(2000);
    expect(screen.getByText("Not saved")).toBeTruthy();
    undo();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await pass(0);
    expect(screen.queryByText("Not saved")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
    quiet.mockRestore();
  });
});

describe("Opening the template editor", () => {
  it("says a template is gone, with the way back to Creator", async () => {
    stores.templates.get.mockResolvedValue(null);
    window.history.pushState(null, "", "/template-builder/t1/overview");
    renderApp();
    act(() => go({ name: "builder", templateId: "t1" }));
    expect(await screen.findByText("This template is gone")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to Creator" }));
    expect(page()).toBe("adminTemplates");
  });

  it("treats another workspace's template as gone", async () => {
    stores.templates.get.mockResolvedValue({ ...draftTemplate, companyId: "c2" });
    window.history.pushState(null, "", "/template-builder/t1/overview");
    renderApp();
    act(() => go({ name: "builder", templateId: "t1" }));
    expect(await screen.findByText("This template is gone")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Layers" })).toBeNull();
  });

  it("goes to New template on a history jump back to a New template entry", async () => {
    // A template first saved in place, so the editor keeps New template's
    // key, then a jump through the history list to an older New template.
    await openEditor({ name: "builder", templateId: "t1", savedInPlace: true });
    act(() => {
      window.history.pushState(null, "", "/template-builder/new");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await waitFor(() => expect(page()).toBe("newTemplate"));
    expect(window.location.pathname).toBe("/template-builder/start");
  });
});
