import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import { SIZE_CATALOG } from "@/lib/templates/platforms";
import type { Company } from "@/lib/types";
import { clearStart, peekStart } from "../builder/startHandoff";
import { NewTemplatePage } from "./NewTemplatePage";

const stores = vi.hoisted(() => ({
  companies: { listCanvasSizes: vi.fn() },
  designImport: {
    isConfigured: vi.fn(() => true),
    canvaStatus: vi.fn(),
    isConnected: vi.fn(),
  },
}));
vi.mock("@/lib/stores", () => ({ stores }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "newTemplate" }, navigate }),
  routeToUrl: () => "/template-builder",
}));

beforeEach(() => {
  vi.clearAllMocks();
  stores.designImport.isConfigured.mockReturnValue(true);
  stores.companies.listCanvasSizes.mockResolvedValue(SIZE_CATALOG);
  stores.designImport.canvaStatus.mockResolvedValue({ enabled: false, connected: false });
  stores.designImport.isConnected.mockResolvedValue(true);
});
afterEach(() => clearStart());

function renderPage() {
  render(
    <AuthContext.Provider
      value={{ company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState}
    >
      <NewTemplatePage />
    </AuthContext.Provider>,
  );
}

describe("New template (Studio 02)", () => {
  it("links back to Create templates", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("link", { name: "Create templates" }));
    expect(navigate).toHaveBeenCalledWith({ name: "adminTemplates" });
  });

  it("opens the editor on a blank canvas at a tile's size", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /^Story/ }));
    expect(peekStart()).toEqual({ kind: "blank", size: { width: 1080, height: 1920 } });
    expect(navigate).toHaveBeenCalledWith({ name: "builder", templateId: null });
  });

  it("opens Choose a size for Custom size", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /^Custom size/ }));
    expect(await screen.findByRole("dialog", { name: "Choose a size" })).toBeTruthy();
  });

  it("says so when the composer holds something other than a Figma frame link", async () => {
    renderPage();
    await userEvent.type(screen.getByRole("textbox", { name: "Figma frame link" }), "hello{Enter}");
    expect((await screen.findByRole("alert")).textContent).toBe("Paste a link to a Figma frame.");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens Import from Figma with a pasted frame link", async () => {
    renderPage();
    const url = "https://www.figma.com/design/abc/File?node-id=1-2";
    await userEvent.click(screen.getByRole("textbox", { name: "Figma frame link" }));
    await userEvent.paste(url);
    await userEvent.click(screen.getByRole("button", { name: "Import" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector("input")?.value).toBe(url);
  });

  it("hides Canva until the plan has it, and the imports on the local backend", async () => {
    renderPage();
    expect(screen.queryByRole("button", { name: "Canva design" })).toBeNull();
    expect(screen.getByRole("button", { name: "Figma frame" })).toBeTruthy();
  });

  it("offers Start blank alone where imports can't run", () => {
    stores.designImport.isConfigured.mockReturnValue(false);
    renderPage();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Figma frame" })).toBeNull();
    expect(screen.getByRole("button", { name: /^Portrait/ })).toBeTruthy();
  });
});
