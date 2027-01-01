import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const stores = vi.hoisted(() => ({
  generate: { isConfigured: () => true },
  templates: { get: vi.fn() },
  generateThreads: { get: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => ({ company: { id: "c1" } }) }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "templateChat", templateId: "t1" }, navigate }),
  routeToUrl: () => "/templates",
}));
// Once it is up this is Generate's own page, tested as that. The composer
// under a chat that is opening needs a brand, and the bar does not.
vi.mock("./GeneratePage", () => ({ GenerateChat: () => <p>The chat</p> }));
vi.mock("../chat/ChatComposer", () => ({ ChatComposer: () => null }));

import { TemplateChatPage } from "./TemplateChatPage";

let narrow = false;
beforeEach(() => {
  vi.clearAllMocks();
  narrow = false;
  window.matchMedia = ((query: string) => ({
    matches: narrow && query.includes("max-width"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

const head = () => document.querySelector<HTMLElement>(".sp-frame__head")!;
const buttons = () => [...head().querySelectorAll("button")].map((b) => b.textContent);

describe("A template chat that isn't up yet, or can't open (J81)", () => {
  it("keeps the bar under Library from loading to a failure and back", async () => {
    let fail = (_: Error) => {};
    stores.templates.get.mockImplementationOnce(() => new Promise((_, no) => (fail = no)));
    render(<TemplateChatPage templateId="t1" />);
    // Loading: the parent, and a bar where the template's name will be.
    expect(head().querySelector("a")?.textContent).toBe("Library");
    expect(head().querySelector("h1")).toBeNull();
    expect(head().querySelector(".ui-skeleton")).not.toBeNull();

    fail(new Error("offline"));
    await screen.findByText("We couldn't load this chat.");
    expect(head().querySelector("a")?.textContent).toBe("Library");
    expect(head().querySelector("h1")?.textContent).toBe("Template");
    expect(buttons()).toEqual([]);

    stores.templates.get.mockResolvedValue({ id: "t1", companyId: "c1", status: "published" });
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("The chat")).toBeTruthy();
  });

  it("stays under Library when the chat isn't there", async () => {
    stores.generateThreads.get.mockResolvedValue(null);
    render(<TemplateChatPage templateId="t1" threadId="gone" />);
    await screen.findByText("We couldn't find this chat.");
    expect(head().querySelector("a")?.textContent).toBe("Library");
    expect(head().querySelector("h1")?.textContent).toBe("Template");
  });

  it("keeps History and New chat under the Phone header below 1024", async () => {
    narrow = true;
    stores.templates.get.mockRejectedValue(new Error("offline"));
    render(<TemplateChatPage templateId="t1" />);
    expect(buttons()).toEqual(["History", "New chat"]);
    await screen.findByText("We couldn't load this chat.");
    expect(buttons()).toEqual(["History", "New chat"]);
  });
});
