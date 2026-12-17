import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import { BrandProvider } from "@/lib/brand/BrandContext";
import type {
  Company,
  GeneratedProposal,
  GenerateThreadRecord,
  TemplateField,
  TemplateSchema,
} from "@/lib/types";
import { ChromeProvider } from "../layout/ChromeContext";
import { generatePageKey, RouterProvider, useRouter, type Route } from "../../router";
import { GeneratePage } from "./GeneratePage";

// The Generate chat whole, against the real router and the page's own
// history, with the stores standing in: what Back and Forward show on a
// chat's address once a chat has been saved in place.

const stores = vi.hoisted(() => ({
  templates: { get: vi.fn(), listPublished: vi.fn(), create: vi.fn() },
  generate: { isConfigured: vi.fn(() => true), generate: vi.fn(), repair: vi.fn() },
  generateThreads: {
    get: vi.fn(),
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    platformsInUse: vi.fn(),
  },
  publicLinks: { isAvailable: vi.fn(() => false) },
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
const template: TemplateSchema = {
  id: "t1",
  companyId: "c1",
  name: "Spring sale",
  description: "",
  category: "Promotions",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1080,
  backgroundUrl: "",
  fields: [headline],
  variants: [],
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
};

const proposal: GeneratedProposal = {
  templateId: "t1",
  templateName: "Spring sale",
  values: { headline: "Spring sale" },
  caption: "Spring is here.",
  why: "",
  imageFieldsNeeded: [],
};

/** The brief each stored chat was started with. */
const BRIEFS: Record<string, string> = {
  x1: "A post for the spring sale",
  x2: "A post for the summer party",
};

/** A saved chat: one message and its finished answer. */
const record = (id: string): GenerateThreadRecord => ({
  id,
  title: `Chat ${id}`,
  platforms: [],
  preview: null,
  templateId: null,
  createdAt: T0,
  updatedAt: T0,
  turns: [
    {
      id: `${id}-u`,
      role: "user",
      text: BRIEFS[id],
      createdAt: T0,
      variations: 1,
      intent: "brief",
    },
    {
      id: `${id}-a`,
      role: "assistant",
      createdAt: T0,
      replyTo: `${id}-u`,
      phase: "done",
      status: "Here it is.",
      warnings: [],
      drafts: [
        { id: `${id}-d`, proposal, canvas: { width: 1080, height: 1080 }, values: proposal.values },
      ],
    },
  ],
});

let go: (to: Route, opts?: { replace?: boolean }) => void;

/** App's Generate route, keyed as App keys it. */
function Pages() {
  const { route, navigate } = useRouter();
  go = navigate;
  if (route.name === "generate") {
    return <GeneratePage key={generatePageKey(route)} threadId={route.threadId} />;
  }
  return <span data-testid="page">{route.name}</span>;
}

/** The app, loaded on the address and history entry the page has now. */
function load() {
  render(
    <AuthContext.Provider
      value={
        { company: { id: "c1", name: "Acme" } as Company, role: "admin" } as unknown as AuthState
      }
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

/** The browser's Back, once its popstate has run. */
const browserBack = () =>
  act(async () => {
    window.history.back();
    await new Promise((r) => setTimeout(r, 30));
  });

const START = "What are we painting today?";
const composer = () => screen.getByRole("textbox", { name: "Describe the post" });

beforeEach(() => {
  vi.clearAllMocks();
  stores.generate.isConfigured.mockReturnValue(true);
  stores.templates.get.mockResolvedValue(template);
  stores.templates.listPublished.mockResolvedValue([template]);
  stores.generateThreads.list.mockResolvedValue([]);
  stores.generateThreads.platformsInUse.mockResolvedValue([]);
  stores.generateThreads.get.mockImplementation(async (_c: string, id: string) => record(id));
  stores.generateThreads.update.mockResolvedValue(undefined);
  stores.brandKits.getActive.mockResolvedValue(null);
  stores.brandAssets.list.mockResolvedValue([]);
});

describe("Back onto a chat that was saved in place", () => {
  it("opens that chat, not the new chat Back came from", async () => {
    // The chat saved in place (its entry marked), then the sidebar's
    // Generate: a new chat at /generate, reloaded here.
    window.history.pushState({ savedInPlace: true }, "", "/generate/c/x1");
    window.history.pushState(null, "", "/generate");
    load();
    await screen.findByText(START);

    await browserBack();
    expect(window.location.pathname).toBe("/generate/c/x1");
    expect(await screen.findByText(BRIEFS.x1)).toBeTruthy();
    expect(screen.queryByText(START)).toBeNull();
    // The entry no longer claims the page that saved it in place.
    // (Forward is checked in a browser: happy-dom's replaceState drops the
    // entries ahead of the one it replaces.)
    expect(window.history.state).toBeNull();
  });

  it("opens that chat, not another chat saved in place since", async () => {
    window.history.pushState({ savedInPlace: true }, "", "/generate/c/x1");
    load();
    await screen.findByText(BRIEFS.x1);
    // A later chat on a page that kept the key it was mounted with ("new"),
    // as Back from History to a chat saved in place gives it.
    act(() => go({ name: "generate", threadId: "x2", savedInPlace: true }));
    await screen.findByText(BRIEFS.x2);

    await browserBack();
    expect(window.location.pathname).toBe("/generate/c/x1");
    expect(await screen.findByText(BRIEFS.x1)).toBeTruthy();
    expect(screen.queryByText(BRIEFS.x2)).toBeNull();
  });
});

describe("A new chat's first save", () => {
  it("moves to the chat's address without remounting the page", async () => {
    window.history.pushState(null, "", "/generate");
    load();
    await screen.findByText(START);
    stores.generate.generate.mockResolvedValue({
      proposals: [proposal],
      warnings: [],
      meta: { model: "m", generatedAt: T0, candidateCount: 1, briefLength: 20 },
    });
    stores.generateThreads.create.mockResolvedValue({ id: "x3" });

    fireEvent.change(composer(), { target: { value: "A post for the autumn fair" } });
    fireEvent.submit(composer().closest("form")!);
    await waitFor(() => expect(window.location.pathname).toBe("/generate/c/x3"));
    expect(window.history.state).toEqual({ savedInPlace: true });
    // Still the page that ran the chat: nothing was read back from the store.
    fireEvent.change(composer(), { target: { value: "Make it shorter" } });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(stores.generateThreads.get).not.toHaveBeenCalled();
    expect((composer() as HTMLTextAreaElement).value).toBe("Make it shorter");
  });
});
