import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import { ProfileProvider } from "@/lib/account/ProfileContext";
import type { AccountProfile } from "@/lib/stores/interfaces";
import type { Company } from "@/lib/types";
import { ColorSchemeProvider } from "@/lib/colorScheme";
import { AccountSection } from "./AccountSection";
import { SettingsToastProvider } from "./settingsToast";

const account = vi.hoisted(() => ({
  available: true,
  isAvailable() {
    return this.available;
  },
  getProfile: vi.fn(async (): Promise<AccountProfile> => ({
    name: "CJ Munafo",
    jobRole: null,
    avatar: null,
  })),
  setDisplayName: vi.fn(async () => undefined),
  setJobRole: vi.fn(async () => undefined),
  setAvatar: vi.fn(async () => "data:image/jpeg;base64,bmV3"),
  removeAvatar: vi.fn(async () => undefined),
  changeEmail: vi.fn(async () => undefined),
  changePassword: vi.fn(async (): Promise<void> => undefined),
  getNotificationPrefs: vi.fn(async () => ({
    inviteAccepted: true,
    weeklyDigest: true,
    linkExpiring: false,
  })),
  setNotificationPrefs: vi.fn(async () => undefined),
}));
vi.mock("@/lib/stores", () => ({ stores: { account } }));

// The crop and the JPEG need a real canvas; the dialog is replaced by its
// outcome and the encoder by a blob.
vi.mock("@/lib/account/avatarImage", () => ({
  avatarBlob: async () => new Blob(["jpeg"], { type: "image/jpeg" }),
}));
vi.mock("@/app/components/ImageCropper", () => ({
  ImageCropper: ({ onCropComplete }: { onCropComplete(d: string): void }) => (
    <button type="button" onClick={() => onCropComplete("data:image/png;base64,Y3JvcA==")}>
      Save photo
    </button>
  ),
}));
vi.mock("@/app/components/imageUpload", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/components/imageUpload")>()),
  readAndDownscale: async () => "data:image/png;base64,cGljaw==",
}));

beforeEach(() => {
  vi.clearAllMocks();
  account.available = true;
});

function renderSection(role: "admin" | "member", over: Partial<AuthState> = {}) {
  const auth = {
    company: { id: "c1", name: "Acme Health" } as Company,
    role,
    user: { id: "u1", email: "cj@acme.com" },
    isDevAuth: false,
    backend: "supabase",
    signOut: async () => {},
    ...over,
  } as unknown as AuthState;
  render(
    <AuthContext.Provider value={auth}>
      <ProfileProvider>
        <ColorSchemeProvider>
          <SettingsToastProvider>
            <AccountSection />
          </SettingsToastProvider>
        </ColorSchemeProvider>
      </ProfileProvider>
    </AuthContext.Provider>,
  );
}

describe("AccountSection, Profile", () => {
  it("saves the name when you leave the field", async () => {
    renderSection("admin");
    const field = await screen.findByRole("textbox", { name: "Name" });
    expect((field as HTMLInputElement).value).toBe("CJ Munafo");
    expect(screen.queryByText("Backend")).toBeNull();
    await userEvent.clear(field);
    await userEvent.type(field, "C. J.{Enter}");
    expect(account.setDisplayName).toHaveBeenCalledWith("u1", "C. J.");
  });

  it("puts the saved name back on Escape, without saving", async () => {
    renderSection("admin");
    const field = await screen.findByRole("textbox", { name: "Name" });
    await userEvent.type(field, " Jr{Escape}");
    expect((field as HTMLInputElement).value).toBe("CJ Munafo");
    expect(account.setDisplayName).not.toHaveBeenCalled();
  });

  it("shows the sign-up name copied from the email as no name yet", async () => {
    account.getProfile.mockResolvedValueOnce({ name: "cj", jobRole: null, avatar: null });
    renderSection("admin");
    const field = (await screen.findByRole("textbox", { name: "Name" })) as HTMLInputElement;
    expect(field.value).toBe("");
    expect(field.placeholder).toBe("Cj");
  });

  it("keeps storage and database messages off screen when a photo fails to save", async () => {
    account.setAvatar.mockRejectedValueOnce(new Error("Bucket not found"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    renderSection("admin");
    await userEvent.click(await screen.findByRole("button", { name: "Upload photo" }));
    const input = document.body.querySelector<HTMLInputElement>(".sp-st-photo__file")!;
    await userEvent.upload(input, new File(["png"], "me.png", { type: "image/png" }));
    await userEvent.click(await screen.findByRole("button", { name: "Save photo" }));
    expect(await screen.findByText("Could not save your photo.")).toBeTruthy();
    expect(screen.queryByText("Bucket not found")).toBeNull();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("saves the role you pick", async () => {
    renderSection("member");
    const role = await screen.findByRole("combobox", { name: "Role" });
    expect(role.textContent).toContain("Choose your role");
    await userEvent.click(role);
    await userEvent.click(screen.getByRole("option", { name: "Design" }));
    expect(account.setJobRole).toHaveBeenCalledWith("u1", "design");
    expect(screen.getByText("Workspace access")).toBeTruthy();
    expect(screen.getByText("Member")).toBeTruthy();
  });

  it("uploads a cropped photo, then offers to change or remove it", async () => {
    renderSection("admin");
    await userEvent.click(await screen.findByRole("button", { name: "Upload photo" }));
    const input = document.body.querySelector<HTMLInputElement>(".sp-st-photo__file")!;
    await userEvent.upload(input, new File(["png"], "me.png", { type: "image/png" }));
    await userEvent.click(await screen.findByRole("button", { name: "Save photo" }));
    await waitFor(() => expect(account.setAvatar).toHaveBeenCalledTimes(1));
    const [userId, blob] = account.setAvatar.mock.calls[0] as unknown as [string, Blob];
    expect(userId).toBe("u1");
    expect(blob.type).toBe("image/jpeg");
    expect(await screen.findByRole("button", { name: "Change photo" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(account.removeAvatar).toHaveBeenCalledWith("u1");
    expect(await screen.findByRole("button", { name: "Upload photo" })).toBeTruthy();
  });

  it("refuses a file that isn't a photo", async () => {
    renderSection("admin");
    await screen.findByRole("button", { name: "Upload photo" });
    const input = document.body.querySelector<HTMLInputElement>(".sp-st-photo__file")!;
    await userEvent.upload(input, new File(["%PDF"], "cv.pdf", { type: "application/pdf" }), {
      applyAccept: false,
    });
    expect(await screen.findByText(/That file type isn't supported/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save photo" })).toBeNull();
  });
});

describe("AccountSection, Email and password", () => {
  it("sends a confirmation link to a new address", async () => {
    renderSection("admin");
    expect(screen.getByText("cj@acme.com")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Change email" }));
    const dialog = await screen.findByRole("dialog", { name: "Change email" });
    const field = within(dialog).getByRole("textbox", { name: "New email" });
    await userEvent.type(field, "CJ@acme.com{Enter}");
    expect(within(dialog).getByText("That's already your email.")).toBeTruthy();
    expect(account.changeEmail).not.toHaveBeenCalled();
    await userEvent.clear(field);
    await userEvent.type(field, "cj@newco.com");
    await userEvent.click(within(dialog).getByRole("button", { name: "Send link" }));
    expect(account.changeEmail).toHaveBeenCalledWith("cj@newco.com");
    expect(
      await within(dialog).findByText(
        "To finish, open the confirmation links sent to cj@acme.com and cj@newco.com. Until then, you sign in with cj@acme.com.",
      ),
    ).toBeTruthy();
  });

  it("checks the password fields, then says when the current one is wrong", async () => {
    account.changePassword.mockRejectedValueOnce({ code: "invalid_credentials" });
    renderSection("admin");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    const dialog = await screen.findByRole("dialog", { name: "Change password" });
    const submit = within(dialog).getByRole("button", { name: "Change password" });
    await userEvent.click(submit);
    expect(within(dialog).getByText("Enter your current password.")).toBeTruthy();
    expect(within(dialog).getByText("Use at least 8 characters.")).toBeTruthy();
    expect(account.changePassword).not.toHaveBeenCalled();

    await userEvent.type(within(dialog).getByLabelText("Current password"), "wrong-one");
    await userEvent.type(within(dialog).getByLabelText("New password"), "brand-new-1");
    await userEvent.type(within(dialog).getByLabelText("Confirm new password"), "brand-new-1");
    await userEvent.click(submit);
    expect(account.changePassword).toHaveBeenCalledWith("cj@acme.com", "wrong-one", "brand-new-1");
    expect(await within(dialog).findByText("That isn't your current password.")).toBeTruthy();

    await userEvent.click(submit);
    expect(await screen.findByText("Password changed.")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Change password" })).toBeNull();
  });

  it("explains on the dev backend, where the profile still works", async () => {
    account.available = false;
    renderSection("admin", { user: null, isDevAuth: true, backend: "local", signOut: undefined });
    expect(await screen.findByRole("textbox", { name: "Name" })).toBeTruthy();
    expect(account.getProfile).toHaveBeenCalledWith("local-dev-user");
    expect(
      screen.getByText(/Changing your email or password needs the Supabase backend/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Change email" })).toBeNull();
    expect(screen.getByText("Backend")).toBeTruthy();
  });
});

describe("AccountSection, Preferences (PHASE-7 §9 D10, D11, D13)", () => {
  it("shows admins all three switches, members two", async () => {
    renderSection("admin");
    expect(await screen.findByRole("switch", { name: "Invited members accepted" })).toBeTruthy();
    document.body.innerHTML = "";
    renderSection("member");
    expect(await screen.findByRole("switch", { name: "Weekly usage digest" })).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Invited members accepted" })).toBeNull();
  });

  it("picks the appearance on a segmented control", () => {
    renderSection("admin");
    expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Dark" })).toBeTruthy();
  });
});
