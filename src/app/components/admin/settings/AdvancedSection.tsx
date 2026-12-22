import React, { useState } from "react";
import { DownloadIcon, TrashIcon } from "@/app/components/icons";
import type { Member } from "@/lib/stores/interfaces";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { buildWorkspaceExport } from "@/lib/export/workspaceExport";
import { toSlug } from "@/lib/companySettings";
import { Button, SettingsCard, Tooltip } from "../../primitives";
import { TypedConfirmModal } from "./SettingsConfirm";
import {
  TransferOwnershipModal,
  transferCandidates,
  useTransferOwnership,
} from "./TransferOwnership";
import { SettingRow } from "./settingsShared";
import { useSettingsToast } from "./settingsToast";

type OnError = (msg: string | null) => void;

/** Settings › Advanced: the Danger zone card (43:3127), last, its title on
 * feedback/error-text and every action a Button S on the right of its
 * Setting row: take your data, hand the keys over, or delete everything.
 * Transfer and delete keep their confirms (PHASE-7 §9 D5). */
export function AdvancedSection() {
  const toast = useSettingsToast();
  const onError: OnError = (msg) => msg && toast(msg);
  return (
    <div className="sp-st-section">
      <SettingsCard title="Danger zone" tone="danger" layout="rows">
        <ExportRow onError={onError} />
        <TransferRow onError={onError} />
        <DeleteRow onError={onError} />
      </SettingsCard>
    </div>
  );
}

function ExportRow({ onError }: { onError: OnError }) {
  const { company } = useAuth();
  const [busy, setBusy] = useState(false);

  const exportData = async () => {
    if (!company) return;
    setBusy(true);
    onError(null);
    try {
      const [brandKit, brandAssets, templates, members, usageEvents] = await Promise.all([
        stores.brandKits.getActive(company.id),
        stores.brandAssets.list(company.id),
        stores.templates.listAll(company.id),
        stores.people.list(company.id),
        stores.usage.listEvents(company.id),
      ]);
      const payload = buildWorkspaceExport({
        company,
        brandKit,
        brandAssets,
        templates,
        members,
        usageEvents,
      });
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${toSlug(company.name) || "workspace"}-export.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingRow
      label="Export workspace data"
      control={() => (
        <Button
          kind="neutral"
          size="sm"
          icon={DownloadIcon}
          disabled={busy}
          onClick={() => void exportData()}
        >
          {busy ? "Assembling…" : "Export as JSON"}
        </Button>
      )}
    />
  );
}

function TransferRow({ onError }: { onError: OnError }) {
  const { company, user, isDevAuth } = useAuth();
  const [choosing, setChoosing] = useState(false);
  const { busy, transfer } = useTransferOwnership(onError);
  const membersState = useAsync<Member[]>(
    () => (company && !isDevAuth ? stores.people.list(company.id) : Promise.resolve([])),
    [company, isDevAuth],
  );
  const members = membersState.status === "ready" ? membersState.data : [];
  const others = transferCandidates(members, user?.id);

  // Transfer waits for someone to hand it to: disabled while you are the
  // only member (or on the local backend, which has no real accounts), its
  // Tooltip saying why (Settings card 43:3178).
  const reason = isDevAuth
    ? "Transferring ownership needs the Supabase backend"
    : membersState.status === "error"
      ? "Your team couldn't be loaded. Reload the page to try again."
      : membersState.status === "ready" && others.length === 0
        ? "You are the only member. Invite someone in People first."
        : null;
  // With a reason the button stays focusable (aria-disabled) so its
  // Tooltip can be reached and read.
  const blocked = reason !== null;
  const button = (
    <Button
      kind="neutral"
      size="sm"
      disabled={busy || (!blocked && membersState.status !== "ready")}
      aria-disabled={blocked || undefined}
      onClick={() => {
        if (blocked) return;
        setChoosing(true);
      }}
    >
      {busy ? "Transferring…" : "Transfer"}
    </Button>
  );

  return (
    <>
      <TransferOwnershipModal
        open={choosing}
        candidates={others}
        onClose={() => setChoosing(false)}
        onConfirm={(target) => void transfer(target)}
      />
      <SettingRow
        label="Transfer ownership"
        control={() => (reason ? <Tooltip label={reason}>{button}</Tooltip> : button)}
      />
    </>
  );
}

function DeleteRow({ onError }: { onError: OnError }) {
  const { company, signOut, refresh } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  // Live counts, not hardcoded copy: the dialog states exactly what is
  // destroyed, from the same stores the rest of the app reads.
  const countsState = useAsync(async () => {
    if (!company) return null;
    const [templates, members, assets, links] = await Promise.all([
      stores.templates.listAll(company.id),
      stores.people.list(company.id).catch(() => []),
      stores.brandAssets.list(company.id),
      stores.publicLinks.isAvailable()
        ? stores.publicLinks.listAll(company.id).catch(() => [])
        : Promise.resolve([]),
    ]);
    return {
      templates: templates.length,
      members: members.length,
      assets: assets.length,
      links: links.length,
    };
  }, [company]);
  const counts = countsState.status === "ready" ? countsState.data : null;

  const destroy = async () => {
    if (!company) return;
    setBusy(true);
    onError(null);
    try {
      await stores.companies.delete(company.id);
      setConfirming(false);
      // Nothing left to stand in: the actor is signed out (or, in dev,
      // dropped back to whatever workspace remains).
      if (signOut) await signOut();
      else await refresh();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Deletion failed.");
      setBusy(false);
    }
  };

  return (
    <>
      <SettingRow
        label="Delete this workspace"
        control={() => (
          <Button
            kind="destructive"
            size="sm"
            icon={TrashIcon}
            disabled={busy || !company}
            onClick={() => setConfirming(true)}
          >
            Delete workspace
          </Button>
        )}
      />
      <TypedConfirmModal
        open={confirming}
        title={`Delete ${company?.name ?? "this workspace"}?`}
        body={
          <>
            <p>This destroys, permanently and immediately:</p>
            <ul className="sp-st-confirm__list">
              <li>
                {counts ? counts.templates : "…"} template{counts?.templates === 1 ? "" : "s"} and
                their fields
              </li>
              <li>
                {counts ? counts.members : "…"} membership{counts?.members === 1 ? "" : "s"}
              </li>
              <li>
                {counts ? counts.assets : "…"} brand asset{counts?.assets === 1 ? "" : "s"}
              </li>
              <li>
                {counts ? counts.links : "…"} public link{counts?.links === 1 ? "" : "s"}
              </li>
              <li>the brand kit and all usage history</li>
            </ul>
            <p>You will be signed out when it completes.</p>
          </>
        }
        expected={company?.name ?? ""}
        confirmLabel="Delete workspace"
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void destroy()}
      />
    </>
  );
}
