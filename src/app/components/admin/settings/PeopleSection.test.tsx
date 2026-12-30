import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { Company } from "@/lib/types";
import type { InviteDelivery, Member } from "@/lib/stores/interfaces";
import {
  PeopleSection,
  inviteSummary,
  memberInitials,
  parseInvites,
  peopleMeta,
  sortMembers,
} from "./PeopleSection";
import { SettingsToastProvider } from "./settingsToast";

const member = (userId: string, name: string | undefined, role: Member["role"]): Member => ({
  userId,
  email: `${(name ?? userId).split(" ")[0].toLowerCase()}@acme.com`,
  name,
  role,
});

const TEAM: Member[] = [
  member("u3", "Marcus Lee", "admin"),
  member("u1", "CJ Munafo", "admin"),
  member("u4", "Ana Ruiz", "member"),
  member("u2", "Priya Shah", "admin"),
  member("u5", "Ben Carter", "member"),
  member("u6", "Chloe Park", "member"),
  member("u7", "Dana Ortiz", "member"),
  member("u8", "Eli Brooks", "member"),
  member("u9", undefined, "member"),
  member("u10", "Zoe Quinn", "member"),
];

const people = vi.hoisted(() => ({
  list: vi.fn(async () => [] as Member[]),
  invite: vi.fn(
    async (_company: string, _address: string, _role: string): Promise<InviteDelivery> => "invited",
  ),
  setRole: vi.fn(async () => undefined),
  remove: vi.fn(async () => undefined),
}));
vi.mock("@/lib/stores", () => ({ stores: { people } }));

const refresh = vi.hoisted(() => vi.fn(async () => {}));

function renderSection({ isDevAuth = false } = {}) {
  people.list.mockResolvedValue(TEAM);
  const auth = {
    company: { id: "c1", name: "Acme Health" } as Company,
    user: { id: "u1" },
    isDevAuth,
    refresh,
  } as unknown as AuthState;
  render(
    <AuthContext.Provider value={auth}>
      <SettingsToastProvider>
        <PeopleSection />
      </SettingsToastProvider>
    </AuthContext.Provider>,
  );
}

describe("PeopleSection (PHASE-7 §9 D2, D8)", () => {
  it("lists you, then admins, then members, eight at a time", async () => {
    renderSection();
    expect(await screen.findByText("10 people · 3 admins")).toBeTruthy();
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(8);
    expect(rows[0].textContent).toContain("CJ MunafoYou");
    expect(rows[1].textContent).toContain("Marcus Lee");
    expect(rows[2].textContent).toContain("Priya Shah");
    expect(rows[3].textContent).toContain("Ana Ruiz");
    await userEvent.click(screen.getByRole("button", { name: "Show all 10 people" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    // Someone with no name yet shows their email alone.
    expect(screen.getByText("u9@acme.com")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show fewer" })).toBeTruthy();
  });

  it("can't change or remove your own row", async () => {
    renderSection();
    const you = (await screen.findAllByRole("listitem"))[0];
    expect(
      (within(you).getByRole("combobox", { name: "Role for CJ Munafo" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (within(you).getByRole("button", { name: "More actions for CJ Munafo" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("removes a member after the confirm", async () => {
    renderSection();
    await userEvent.click(await screen.findByRole("button", { name: "More actions for Ana Ruiz" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Remove from workspace" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Remove Ana Ruiz from Acme Health?");
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove member" }));
    expect(people.remove).toHaveBeenCalledWith("c1", "u4");
  });

  it("transfers ownership from a member's More menu, that member already chosen", async () => {
    people.setRole.mockClear();
    renderSection();
    await userEvent.click(await screen.findByRole("button", { name: "More actions for Ana Ruiz" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Transfer ownership" }));
    const dialog = await screen.findByRole("dialog", { name: "Transfer ownership" });
    expect(within(dialog).getByRole("combobox", { name: "New owner" }).textContent).toContain(
      "Ana Ruiz (ana@acme.com)",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Transfer" }));
    expect(people.setRole.mock.calls).toEqual([
      ["c1", "u4", "admin"],
      ["c1", "u1", "member"],
    ]);
    expect(refresh).toHaveBeenCalled();
  });

  it("hands ownership to an admin without promoting them again", async () => {
    people.setRole.mockClear();
    renderSection();
    await userEvent.click(
      await screen.findByRole("button", { name: "More actions for Marcus Lee" }),
    );
    await userEvent.click(await screen.findByRole("menuitem", { name: "Transfer ownership" }));
    const dialog = await screen.findByRole("dialog", { name: "Transfer ownership" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Transfer" }));
    expect(people.setRole.mock.calls).toEqual([["c1", "u1", "member"]]);
  });

  it("offers no transfer on the local backend", async () => {
    renderSection({ isDevAuth: true });
    await userEvent.click(await screen.findByRole("button", { name: "More actions for Ana Ruiz" }));
    expect(await screen.findByRole("menuitem", { name: "Remove from workspace" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Transfer ownership" })).toBeNull();
  });

  it("invites, then says so in a toast", async () => {
    renderSection();
    const field = await screen.findByRole("textbox", { name: "Emails to invite" });
    const invite = screen.getByRole("button", { name: "Invite" }) as HTMLButtonElement;
    expect(invite.disabled).toBe(true);
    await userEvent.type(field, "New@Acme");
    expect(invite.disabled).toBe(true); // not an email yet
    await userEvent.type(field, ".com{Enter}");
    expect(people.invite).toHaveBeenCalledWith("c1", "new@acme.com", "member");
    expect(await screen.findByText("Invite sent to new@acme.com.")).toBeTruthy();
  });

  it("invites several emails at once", async () => {
    renderSection();
    const field = await screen.findByRole("textbox", { name: "Emails to invite" });
    await userEvent.type(field, "a@acme.com, b@acme.com{Enter}");
    expect(people.invite).toHaveBeenCalledWith("c1", "a@acme.com", "member");
    expect(people.invite).toHaveBeenCalledWith("c1", "b@acme.com", "member");
    expect(await screen.findByText("Invites sent to 2 people.")).toBeTruthy();
  });

  it("tries every address and keeps the ones that failed", async () => {
    people.invite.mockImplementation(async (_c: string, address: string) => {
      if (address === "b@acme.com") throw new Error("Already a member.");
      return "invited";
    });
    renderSection();
    const field = (await screen.findByRole("textbox", {
      name: "Emails to invite",
    })) as HTMLInputElement;
    await userEvent.type(field, "a@acme.com, b@acme.com, c@acme.com{Enter}");
    expect(people.invite).toHaveBeenCalledWith("c1", "c@acme.com", "member");
    expect(
      await screen.findByText(
        "Invites sent to 2 people. b@acme.com wasn't sent: Already a member.",
      ),
    ).toBeTruthy();
    expect(field.value).toBe("b@acme.com");
    people.invite.mockImplementation(async () => "invited");
  });

  it("says when someone was added but no email went", async () => {
    people.invite.mockResolvedValueOnce("unsent");
    renderSection();
    const field = await screen.findByRole("textbox", { name: "Emails to invite" });
    await userEvent.type(field, "old@acme.com{Enter}");
    expect(
      await screen.findByText("old@acme.com was added, but the email didn't go."),
    ).toBeTruthy();
    expect(screen.queryByText(/Invite sent/)).toBeNull();
  });

  it("sums up a mix of outcomes, a sentence each", () => {
    expect(
      inviteSummary([
        { address: "a@x.com", delivery: "added" },
        { address: "b@x.com", delivery: "invited" },
        { address: "c@x.com", delivery: "member" },
        { address: "d@x.com", delivery: "added" },
      ]),
    ).toBe(
      "Invite sent to b@x.com. 2 people were added and emailed. c@x.com is already in this workspace.",
    );
    expect(inviteSummary([])).toBe("");
  });

  it("helpers", () => {
    expect(peopleMeta([member("a", "A", "admin")])).toBe("1 person · 1 admin");
    expect(memberInitials(member("x", "Priya Shah", "member"))).toBe("PS");
    expect(memberInitials(member("x.y", undefined, "member"))).toBe("XY");
    expect(sortMembers(TEAM, "u1")[0].userId).toBe("u1");
    expect(parseInvites("A@x.com, b@y.org b@y.org")).toEqual(["a@x.com", "b@y.org"]);
    expect(parseInvites("a@x.com, nope")).toBeNull();
    expect(parseInvites("  ")).toBeNull();
  });
});
