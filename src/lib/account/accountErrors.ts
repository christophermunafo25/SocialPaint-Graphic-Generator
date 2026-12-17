// Settings, Account's sign-in forms: their rules and messages. Like the sign
// in gate (gateErrors.ts), each message sits under the field it belongs to
// and Supabase's own text never reaches the screen.

import { MIN_PASSWORD } from "../auth/gateErrors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RATE_LIMITED = "Too many tries. Wait a minute, then try again.";
const SOMETHING_WRONG = "Something went wrong. Try again.";
const SHORT = `Use at least ${MIN_PASSWORD} characters.`;

type AuthError = { code?: string; status?: number } | null;

const isRateLimited = (e: AuthError): boolean =>
  e?.code === "over_request_rate_limit" ||
  e?.code === "over_email_send_rate_limit" ||
  e?.status === 429;

/** The new address, present, well formed and not the one you have. */
export function validateNewEmail(next: string, current: string): string | undefined {
  const value = next.trim();
  if (!value) return "Enter your new email.";
  if (!EMAIL.test(value)) return "Enter a valid email address.";
  if (value.toLowerCase() === current.trim().toLowerCase()) return "That's already your email.";
  return undefined;
}

/** A Supabase error from starting an email change, as the form words it. */
export function emailChangeErrorFor(error: unknown): string {
  const e = error as AuthError;
  if (e?.code === "email_exists" || e?.code === "user_already_exists") {
    return "That email already has an account.";
  }
  if (e?.code === "email_address_invalid") return "Enter a valid email address.";
  if (isRateLimited(e)) return RATE_LIMITED;
  return SOMETHING_WRONG;
}

export interface PasswordErrors {
  current?: string;
  next?: string;
  confirm?: string;
}

export const hasPasswordErrors = (e: PasswordErrors): boolean =>
  !!(e.current || e.next || e.confirm);

/** The rules that run on save: the current password, a new one long enough
 * and different, typed the same twice. */
export function validatePasswordChange(
  current: string,
  next: string,
  confirm: string,
): PasswordErrors {
  const errors: PasswordErrors = {};
  if (!current) errors.current = "Enter your current password.";
  if (next.length < MIN_PASSWORD) errors.next = SHORT;
  else if (current && next === current) errors.next = "Choose a different password.";
  if (!errors.next && confirm !== next) errors.confirm = "These passwords don't match.";
  return errors;
}

/** A Supabase error from changing the password, under the field it is about. */
export function passwordChangeErrorFor(error: unknown): PasswordErrors {
  const e = error as AuthError;
  if (e?.code === "invalid_credentials") return { current: "That isn't your current password." };
  if (e?.code === "same_password") return { next: "Choose a different password." };
  // GoTrue says weak for a short, simple or leaked password alike.
  if (e?.code === "weak_password") return { next: "Choose a stronger password." };
  if (isRateLimited(e)) return { confirm: RATE_LIMITED };
  return { confirm: SOMETHING_WRONG };
}
