import React, { useState } from "react";
import type { Role } from "@/lib/types";
import type { InviteDelivery, Member } from "@/lib/stores/interfaces";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { personInitials } from "@/lib/account/names";
import { useProfile } from "@/lib/account/ProfileContext";
import { ErrorState } from "../../ErrorState";
import { PersonAvatar } from "../../PersonAvatar";
import { Button, Input, RowMenu, Select, SettingsCard, SkeletonRows } from "../../primitives";
import { ConfirmModal } from "./SettingsConfirm";
import {
  TransferOwnershipModal,
  transferCandidates,
  useCanTransferOwnership,
  useTransferOwnership,
} from "./TransferOwnership";
import { DevBackendNotice } from "./settingsShared";
import { useSettingsToast } from "./settingsToast";

const ROLE_OPTIONS: Array<{ value: Role; label: string }> = [
  { value: "member", label: "Member" },
  { value: "admin", label: "Admin" },
];

/** A plain email check: something@something.tld, no spaces. */
const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

/** The addresses an Invite bar entry holds: commas (or spaces) apart,
 * lowercased, each once. Null when any of them is not an email, so Invite
 * stays disabled until every one is (Invite bar 35:697). */
export function parseInvites(raw: string): string[] | null {
  const parts = raw
    .split(/[\s,;]+/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0 || !parts.every((p) => EMAIL.test(p))) return null;
  return [...new Set(parts)];
}

interface Invited {
  address: string;
  delivery: InviteDelivery;
}

/** What the invites did, a sentence per outcome. It says an email went only
 * when one did. */
export function inviteSummary(done: Invited[]): string {
  const line = (
    delivery: InviteDelivery,
    one: (address: string) => string,
    many: (count: number) => string,
  ) => {
    const hits = done.filter((d) => d.delivery === delivery);
    if (hits.length === 0) return "";
    return hits.length === 1 ? one(hits[0].address) : many(hits.length);
  };
  return [
    line(
      "invited",
      (a) => `Invite sent to ${a}.`,
      (n) => `Invites sent to ${n} people.`,
    ),
    line(
      "added",
      (a) => `${a} was added and emailed.`,
      (n) => `${n} people were added and emailed.`,
    ),
    line(
      "member",
      (a) => `${a} is already in this workspace.`,
      (n) => `${n} people are already in this workspace.`,
    ),
    line(
      "unsent",
      (a) => `${a} was added, but the email didn't go.`,
      (n) => `${n} people were added, but their emails didn't go.`,
    ),
  ]
    .filter(Boolean)
    .join(" ");
}

/** Rows shown before "Show all {n} people" (PHASE-7 §9 D8). */
const CAP = 8;

/** You first, then admins, then members, each by name (or email). */
export function sortMembers(members: Member[], viewerId: string | undefined): Member[] {
  const key = (m: Member) => (m.name?.trim() || m.email).toLowerCase();
  const rank = (m: Member) => (m.userId === viewerId ? 0 : m.role === "admin" ? 1 : 2);
  return [...members].sort((a, b) => rank(a) - rank(b) || key(a).localeCompare(key(b)));
}

/** "26 people · 3 admins". */
export function peopleMeta(members: Member[]): string {
  const admins = members.filter((m) => m.role === "admin").length;
  const people = `${members.length} ${members.length === 1 ? "person" : "people"}`;
  return `${people} · ${admins} ${admins === 1 ? "admin" : "admins"}`;
}

/** Two letters for a member: the first letters of their first two names,
 * or the first two letters of their email. */
export function memberInitials(m: Member): string {
  return personInitials(m.name, m.email);
}

/** Settings › People (Settings card 43:2888): the Invite bar, then a
 * Member row per person: invite by email, change roles, remove.
 * Invites are sent by the invite-member Edge Function (admin-verified
 * server-side), and an invited person is a member at once. Rows show the
 * name over the email; the list stops at eight with "Show all {n} people"
 * (PHASE-7 §9 D2, D8). */
export function PeopleSection() {
  const { company, user, isDevAuth } = useAuth();
  const { profile } = useProfile();
  const toast = useSettingsToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [transferTo, setTransferTo] = useState<Member | null>(null);

  /** Bumped after mutations so the list reloads through the same hook. */
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  const membersState = useAsync(
    () => (company ? stores.people.list(company.id) : Promise.resolve([])),
    [company, version],
  );
  const members = membersState.status === "ready" ? sortMembers(membersState.data, user?.id) : [];
  const shown = showAll ? members : members.slice(0, CAP);

  const failed = (e: unknown, fallback: string) =>
    toast(e instanceof Error && e.message ? e.message : fallback);

  // Transfer ownership, the same flow as the Danger zone's, opened with the
  // row's member chosen. Offered on every row but your own, on the
  // Supabase backend only.
  const canTransfer = useCanTransferOwnership();
  const { transfer } = useTransferOwnership((msg) => msg && toast(msg));

  const addresses = parseInvites(email);
  const invite = async () => {
    if (!company || !addresses) return;
    setBusy(true);
    // Every address is tried; the ones that fail stay in the field so
    // Invite can try them again.
    const done: Invited[] = [];
    const missed: string[] = [];
    let firstError: unknown = null;
    for (const address of addresses) {
      try {
        done.push({ address, delivery: await stores.people.invite(company.id, address, role) });
      } catch (e) {
        missed.push(address);
        firstError ??= e;
      }
    }
    setBusy(false);
    setEmail(missed.join(", "));
    if (done.length) reload();
    const sentLine = inviteSummary(done);
    if (!missed.length) {
      toast(sentLine);
      return;
    }
    const reason =
      firstError instanceof Error && firstError.message ? firstError.message : "Invite failed.";
    const missedLine =
      missed.length === 1
        ? `${missed[0]} wasn't sent: ${reason}`
        : `${missed.length} weren't sent: ${reason}`;
    toast(sentLine ? `${sentLine} ${missedLine}` : missedLine);
  };

  const confirmRemove = () => {
    if (!company || !removing) return;
    const who = removing;
    setRemoving(null);
    void stores.people
      .remove(company.id, who.userId)
      .then(reload)
      .catch((e) => failed(e, `Couldn't remove ${who.name ?? who.email}.`));
  };

  const changeRole = (m: Member, next: Role) => {
    if (!company || next === m.role) return;
    void stores.people
      .setRole(company.id, m.userId, next)
      .then(reload)
      .catch((e) => failed(e, `Couldn't change ${m.name?.trim() || m.email}'s role.`));
  };

  return (
    <div className="sp-st-section">
      <ConfirmModal
        open={removing !== null}
        title={`Remove ${removing?.name ?? removing?.email ?? ""} from ${company?.name ?? "this workspace"}?`}
        body="They lose access to this workspace straight away. You can invite them again later."
        confirmLabel="Remove member"
        onCancel={() => setRemoving(null)}
        onConfirm={confirmRemove}
      />
      <TransferOwnershipModal
        open={transferTo !== null}
        candidates={transferCandidates(members, user?.id)}
        initialTargetId={transferTo?.userId}
        onClose={() => setTransferTo(null)}
        onConfirm={(target) => void transfer(target)}
      />

      <SettingsCard
        title="People"
        action={
          members.length > 0 && (
            <span className="t-caption-m sp-st-meta">{peopleMeta(members)}</span>
          )
        }
      >
        {isDevAuth && (
          <DevBackendNotice>
            People management needs the Supabase backend with auth enabled. This dev backend has no
            real accounts.
          </DevBackendNotice>
        )}

        <form
          className="sp-st-invite"
          aria-label="Invite people"
          onSubmit={(e) => {
            e.preventDefault();
            void invite();
          }}
        >
          <Input
            type="text"
            inputMode="email"
            autoComplete="off"
            spellCheck={false}
            aria-label="Emails to invite"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            disabled={isDevAuth}
          />
          <Select
            ariaLabel="Invite as"
            className="sp-st-invite__role"
            value={role}
            options={ROLE_OPTIONS}
            onSelect={(v) => setRole(v as Role)}
            disabled={isDevAuth}
          />
          <Button type="submit" kind="primary" disabled={busy || !addresses || isDevAuth}>
            {busy ? "Inviting…" : "Invite"}
          </Button>
        </form>

        {membersState.status === "loading" ? (
          <SkeletonRows rows={3} inset="var(--space-12) 0" label="Loading your team" />
        ) : membersState.status === "error" ? (
          <ErrorState
            layout="inline"
            title="We couldn't load your team."
            detail="Check your connection and try again."
            onRetry={membersState.retry}
          />
        ) : members.length === 0 ? (
          <p className="t-body-m sp-st-empty">No members yet.</p>
        ) : (
          <ul className="sp-st-list">
            {shown.map((m) => {
              const you = m.userId === user?.id;
              const name = m.name?.trim() || m.email;
              return (
                <li key={m.userId} className="sp-st-member">
                  <PersonAvatar
                    avatar={you ? (profile?.avatar ?? null) : m.avatar}
                    initials={memberInitials(m)}
                    size="lg"
                  />
                  <span className="sp-st-member__text">
                    <span className="sp-st-member__name">
                      <span className="t-label-m" title={name}>
                        {name}
                      </span>
                      {you && <span className="t-caption-m sp-st-member__you">You</span>}
                    </span>
                    {m.name?.trim() && (
                      <span className="t-caption-m sp-st-meta sp-st-member__email" title={m.email}>
                        {m.email}
                      </span>
                    )}
                  </span>
                  <Select
                    ariaLabel={`Role for ${name}`}
                    className="sp-st-member__role"
                    value={m.role}
                    options={ROLE_OPTIONS}
                    onSelect={(next) => changeRole(m, next as Role)}
                    disabled={you}
                  />
                  <RowMenu
                    label={`More actions for ${name}`}
                    disabled={you}
                    groups={[
                      ...(canTransfer
                        ? [
                            {
                              items: [
                                {
                                  label: "Transfer ownership",
                                  onSelect: () => setTransferTo(m),
                                },
                              ],
                            },
                          ]
                        : []),
                      {
                        items: [
                          {
                            label: "Remove from workspace",
                            destructive: true,
                            onSelect: () => setRemoving(m),
                          },
                        ],
                      },
                    ]}
                  />
                </li>
              );
            })}
          </ul>
        )}

        {members.length > CAP && (
          <button
            type="button"
            className="ui-reset ui-ring t-label-m sp-st-show-all"
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? "Show fewer" : `Show all ${members.length} people`}
          </button>
        )}
      </SettingsCard>
    </div>
  );
}
