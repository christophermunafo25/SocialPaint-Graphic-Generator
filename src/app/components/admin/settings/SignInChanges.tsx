import React, { useEffect, useState } from "react";
import { stores } from "@/lib/stores";
import {
  emailChangeErrorFor,
  hasPasswordErrors,
  passwordChangeErrorFor,
  validateNewEmail,
  validatePasswordChange,
  type PasswordErrors,
} from "@/lib/account/accountErrors";
import { Button, Field, Input, Modal, ModalActions, ModalBody } from "../../primitives";
import { useSettingsToast } from "./settingsToast";

/** Change email: the new address, then Send link. Under Supabase's secure
 * email change (its default) a confirmation link goes to the current address
 * and one to the new one, and nothing changes until both are opened, so the
 * dialog ends by naming both inboxes. */
export function ChangeEmailModal({
  open,
  email,
  onClose,
}: {
  open: boolean;
  email: string;
  onClose(): void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setValue("");
    setError(undefined);
    setBusy(false);
    setSentTo(null);
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const invalid = validateNewEmail(value, email);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    try {
      await stores.account.changeEmail(value.trim());
      setSentTo(value.trim());
    } catch (err) {
      setError(emailChangeErrorFor(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Change email"
      className="ui-confirm"
    >
      {sentTo ? (
        <>
          <ModalBody size="sm">
            <p>
              To finish, open the confirmation links sent to {email} and {sentTo}. Until then, you
              sign in with {email}.
            </p>
          </ModalBody>
          <ModalActions>
            <Button kind="primary" onClick={onClose}>
              Done
            </Button>
          </ModalActions>
        </>
      ) : (
        <form className="sp-st-dialog-form" noValidate onSubmit={(e) => void submit(e)}>
          <Field label="New email" error={error}>
            <Input
              type="email"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(undefined);
              }}
              autoComplete="email"
              spellCheck={false}
            />
          </Field>
          <ModalActions>
            <Button kind="neutral" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button kind="primary" type="submit" busy={busy}>
              Send link
            </Button>
          </ModalActions>
        </form>
      )}
    </Modal>
  );
}

/** Change password: the current one, then the new one twice. The current
 * one is checked by signing in with it before the new one is set. */
export function ChangePasswordModal({
  open,
  email,
  onClose,
}: {
  open: boolean;
  email: string;
  onClose(): void;
}) {
  const toast = useSettingsToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setCurrent("");
    setNext("");
    setConfirm("");
    setErrors({});
    setBusy(false);
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const invalid = validatePasswordChange(current, next, confirm);
    setErrors(invalid);
    if (hasPasswordErrors(invalid)) return;
    setBusy(true);
    try {
      await stores.account.changePassword(email, current, next);
      onClose();
      toast("Password changed.");
    } catch (err) {
      setErrors(passwordChangeErrorFor(err));
      setBusy(false);
    }
  };

  const clear = (field: keyof PasswordErrors) =>
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

  return (
    <Modal
      open={open}
      onOpenChange={(open) => !open && onClose()}
      title="Change password"
      className="ui-confirm"
    >
      <form className="sp-st-dialog-form" noValidate onSubmit={(e) => void submit(e)}>
        {/* The account's email, for the browser's password manager. */}
        <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
        <Field label="Current password" error={errors.current}>
          <Input
            type="password"
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              clear("current");
            }}
            autoComplete="current-password"
          />
        </Field>
        <Field label="New password" error={errors.next}>
          <Input
            type="password"
            value={next}
            onChange={(e) => {
              setNext(e.target.value);
              clear("next");
            }}
            autoComplete="new-password"
          />
        </Field>
        <Field label="Confirm new password" error={errors.confirm}>
          <Input
            type="password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              clear("confirm");
            }}
            autoComplete="new-password"
          />
        </Field>
        <ModalActions>
          <Button kind="neutral" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" type="submit" busy={busy}>
            Change password
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
