import React, { useEffect, useState } from "react";
import type { Member } from "@/lib/stores/interfaces";
import { stores } from "@/lib/stores";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button, Field, Modal, ModalActions, ModalBody, Select } from "../../primitives";

/** The one transfer-ownership flow, opened from the Danger zone in
 * Settings › Advanced and from a Member row's More menu in Settings ›
 * People. Who can transfer: an admin (both entry points are admin-only),
 * on the Supabase backend. To whom: anyone in the workspace but you. */

/** Whether a transfer can run at all for the viewer: the local backend
 * has no real accounts to hand anything to. */
export function useCanTransferOwnership(): boolean {
  const { company, user, isDevAuth } = useAuth();
  return Boolean(company && user && !isDevAuth);
}

/** The people a viewer can hand ownership to: everyone but themselves. */
export function transferCandidates(members: Member[], viewerId: string | undefined): Member[] {
  return members.filter((m) => m.userId !== viewerId);
}

/** Runs the transfer: promote the new owner first, then step down, so at
 * no instant is the workspace without an admin. */
export function useTransferOwnership(onError: (msg: string | null) => void) {
  const { company, user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const transfer = async (target: Member) => {
    if (!company || !user) return;
    setBusy(true);
    onError(null);
    try {
      if (target.role !== "admin") {
        await stores.people.setRole(company.id, target.userId, "admin");
      }
      await stores.people.setRole(company.id, user.id, "member");
      await refresh();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Transfer failed.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, transfer };
}

const who = (m: Member) => (m.name ? `${m.name} (${m.email})` : m.email);

export interface TransferOwnershipModalProps {
  open: boolean;
  /** Everyone the viewer can hand ownership to. */
  candidates: Member[];
  /** The member chosen when it opens (a Member row's own), or none. */
  initialTargetId?: string;
  onClose(): void;
  onConfirm(target: Member): void;
}

/** The confirm: a New owner Select and Transfer, disabled until someone
 * is chosen. */
export function TransferOwnershipModal({
  open,
  candidates,
  initialTargetId,
  onClose,
  onConfirm,
}: TransferOwnershipModalProps) {
  const [targetId, setTargetId] = useState(initialTargetId ?? "");
  // Each opening starts from its entry point's choice.
  useEffect(() => {
    if (open) setTargetId(initialTargetId ?? "");
  }, [open, initialTargetId]);
  const target = candidates.find((m) => m.userId === targetId) ?? null;

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Transfer ownership"
      className="ui-confirm"
    >
      <ModalBody size="sm">
        They become an admin and you become a member. Only they, or another admin, can give admin
        back to you afterwards.
      </ModalBody>
      <Field label="New owner">
        <Select
          ariaLabel="New owner"
          placeholder="Choose a member…"
          value={targetId || undefined}
          options={candidates.map((m) => ({ value: m.userId, label: who(m) }))}
          onSelect={setTargetId}
        />
      </Field>
      <ModalActions>
        <Button kind="neutral" onClick={onClose}>
          Cancel
        </Button>
        <Button
          kind="primary"
          disabled={!target}
          onClick={() => {
            if (!target) return;
            onClose();
            onConfirm(target);
          }}
        >
          Transfer
        </Button>
      </ModalActions>
    </Modal>
  );
}
