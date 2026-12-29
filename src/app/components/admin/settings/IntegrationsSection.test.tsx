import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { Company, IntegrationConnectionInfo } from "@/lib/types";
import { IntegrationsSection } from "./IntegrationsSection";
import { SettingsToastProvider } from "./settingsToast";

const designImport = vi.hoisted(() => ({
  isConfigured: vi.fn(() => true),
  connectionInfo: vi.fn(async () => [] as IntegrationConnectionInfo[]),
  disconnect: vi.fn(async () => undefined),
  connect: vi.fn(async () => undefined),
  canvaConnectStart: vi.fn(),
}));
const companies = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock("@/lib/stores", () => ({ stores: { designImport, companies } }));

const FIGMA: IntegrationConnectionInfo = {
  provider: "figma",
  enabled: true,
  connected: true,
  connectedByEmail: "cj@acme.com",
  connectedAt: "2026-09-14T12:00:00Z",
} as IntegrationConnectionInfo;
const CANVA: IntegrationConnectionInfo = {
  provider: "canva",
  enabled: true,
  connected: false,
} as IntegrationConnectionInfo;

function renderSection(rows: IntegrationConnectionInfo[]) {
  designImport.connectionInfo.mockResolvedValue(rows);
  const auth = { company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState;
  render(
    <AuthContext.Provider value={auth}>
      <SettingsToastProvider>
        <IntegrationsSection />
      </SettingsToastProvider>
    </AuthContext.Provider>,
  );
}

/** The section over a company that changes when `refresh` runs, as the auth
 * provider's does: it reloads whatever the last save stored. */
function SectionOverCompany({ start, address }: { start: boolean | undefined; address?: string }) {
  const [company, setCompany] = React.useState({
    id: "c1",
    name: "Acme",
    connectedAppsEnabled: start,
    connectorAddress: address,
  } as Company);
  const refresh = async () => {
    const [last] = companies.update.mock.results.slice(-1);
    const saved = (await last.value) as Company;
    setCompany({ ...saved, connectorAddress: address });
  };
  return (
    <AuthContext.Provider value={{ company, refresh } as unknown as AuthState}>
      <SettingsToastProvider>
        <IntegrationsSection />
      </SettingsToastProvider>
    </AuthContext.Provider>
  );
}

describe("Claude's switch (0057)", () => {
  const theSwitch = () =>
    screen.getByRole<HTMLInputElement>("switch", { name: "Let people connect Claude" });
  beforeEach(() => {
    designImport.isConfigured.mockReturnValue(true);
    companies.update.mockReset();
    companies.update.mockImplementation(async (id: string, patch: object) => ({
      id,
      name: "Acme",
      ...patch,
    }));
  });

  it.each([
    [undefined, false],
    [false, false],
    [true, true],
  ])("shows the company's value: %s", (start, on) => {
    render(<SectionOverCompany start={start} />);
    expect(theSwitch().checked).toBe(on);
  });

  it("saves the new value, both ways, with nothing to confirm", async () => {
    render(<SectionOverCompany start={false} />);
    await userEvent.click(theSwitch());
    expect(companies.update).toHaveBeenLastCalledWith("c1", { connectedAppsEnabled: true });
    await waitFor(() => expect(theSwitch().checked).toBe(true));
    await userEvent.click(theSwitch());
    expect(companies.update).toHaveBeenLastCalledWith("c1", { connectedAppsEnabled: false });
    await waitFor(() => expect(theSwitch().checked).toBe(false));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays put when a save fails, and says so", async () => {
    companies.update.mockRejectedValue(new Error("The network dropped."));
    render(<SectionOverCompany start={false} />);
    await userEvent.click(theSwitch());
    expect(await screen.findByText("The network dropped.")).toBeTruthy();
    expect(theSwitch().checked).toBe(false);
    expect(theSwitch().disabled).toBe(false);
  });

  it("leaves the cards under it alone, a token being typed included", async () => {
    designImport.connectionInfo.mockClear();
    designImport.connectionInfo.mockResolvedValue([FIGMA, CANVA]);
    render(<SectionOverCompany start={false} />);
    await userEvent.click(await screen.findByRole("button", { name: "Reconnect" }));
    const token = screen.getByLabelText<HTMLInputElement>("Personal access token");
    await userEvent.type(token, "half-typed");
    await userEvent.click(theSwitch());
    await waitFor(() => expect(theSwitch().checked).toBe(true));
    expect(screen.getByLabelText("Personal access token")).toBe(token);
    expect(token.value).toBe("half-typed");
    expect(designImport.connectionInfo).toHaveBeenCalledTimes(1);
  });

  it("comes first, and shows on the dev backend too", async () => {
    renderSection([FIGMA, CANVA]);
    await screen.findByRole("heading", { name: /Figma/ });
    expect(screen.getAllByRole("heading")[0].textContent).toBe("Claude");
    cleanup();
    designImport.isConfigured.mockReturnValue(false);
    renderSection([]);
    const notice = screen.getByText(/Integrations need the Supabase backend/);
    const card = screen.getByRole("heading", { name: "Claude" });
    expect(card.compareDocumentPosition(notice)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe("the address people add to Claude (0058)", () => {
  const ADDRESS = "https://qa.supabase.co/functions/v1/mcp/0123456789abcdef0123456789abcdef";
  const field = () =>
    screen.queryByRole<HTMLInputElement>("textbox", { name: "Connector address" });
  beforeEach(() => {
    designImport.isConfigured.mockReturnValue(true);
    companies.update.mockReset();
    companies.update.mockImplementation(async (id: string, patch: object) => ({
      id,
      name: "Acme",
      ...patch,
    }));
  });

  it("shows while people may connect, and only then", async () => {
    render(<SectionOverCompany start={false} address={ADDRESS} />);
    expect(field()).toBeNull();
    const theSwitch = screen.getByRole("switch", { name: "Let people connect Claude" });
    await userEvent.click(theSwitch);
    await waitFor(() => expect(field()?.value).toBe(ADDRESS));
    expect(field()?.readOnly).toBe(true);
    // The whole of it, where the field cuts it off.
    expect(field()?.title).toBe(ADDRESS);
    await userEvent.click(theSwitch);
    await waitFor(() => expect(field()).toBeNull());
  });

  it("isn't there for a company without one, on the local backend", () => {
    render(<SectionOverCompany start />);
    expect(field()).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
  });

  it("copies whole, and says so", async () => {
    const user = userEvent.setup();
    render(<SectionOverCompany start address={ADDRESS} />);
    await user.click(field()!);
    expect([field()!.selectionStart, field()!.selectionEnd]).toEqual([0, ADDRESS.length]);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe(ADDRESS);
  });

  it("never claims a copy the browser refused", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    render(<SectionOverCompany start address={ADDRESS} />);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Couldn't copy the address.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
  });
});

describe("IntegrationsSection (PHASE-7 §9 D5, D9)", () => {
  beforeEach(() => {
    designImport.isConfigured.mockReturnValue(true);
  });

  it("draws each provider's state, as the frame does", async () => {
    renderSection([FIGMA, CANVA]);
    const figma = (await screen.findByRole("heading", { name: /Figma/ })).closest("section")!;
    expect(within(figma).getByText("Connected")).toBeTruthy();
    expect(within(figma).getByText(/Connected by cj@acme\.com on/)).toBeTruthy();
    expect(within(figma).getByRole("button", { name: "Reconnect" })).toBeTruthy();
    const canva = screen.getByRole("heading", { name: /Canva/ }).closest("section")!;
    expect(within(canva).getByText("Not connected")).toBeTruthy();
    expect(within(canva).getByRole("button", { name: "Connect" })).toBeTruthy();
    expect(within(canva).queryByRole("button", { name: "Disconnect" })).toBeNull();
  });

  it("shows a provider the server hasn't enabled as Not available, with no buttons", async () => {
    renderSection([{ ...CANVA, enabled: false }]);
    const canva = (await screen.findByRole("heading", { name: /Canva/ })).closest("section")!;
    expect(within(canva).getByText("Not available")).toBeTruthy();
    expect(within(canva).queryByRole("button")).toBeNull();
  });

  it("disconnects only after the confirm", async () => {
    renderSection([FIGMA]);
    await userEvent.click(await screen.findByRole("button", { name: "Disconnect" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Disconnect Figma?");
    expect(designImport.disconnect).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Disconnect" }));
    expect(designImport.disconnect).toHaveBeenCalledWith("c1", "figma");
  });

  it("opens the token form under Figma", async () => {
    renderSection([FIGMA]);
    await userEvent.click(await screen.findByRole("button", { name: "Reconnect" }));
    expect(screen.getByLabelText("Personal access token")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "How to get a token (opens in a new tab)" }),
    ).toBeTruthy();
  });
});
