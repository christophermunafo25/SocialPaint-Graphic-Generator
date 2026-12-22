import { describe, expect, it } from "vitest";
import {
  emailChangeErrorFor,
  hasPasswordErrors,
  passwordChangeErrorFor,
  validateNewEmail,
  validatePasswordChange,
} from "./accountErrors";

describe("validateNewEmail", () => {
  it("needs a well formed address that is not the current one", () => {
    expect(validateNewEmail("", "a@example.com")).toBe("Enter your new email.");
    expect(validateNewEmail("nope", "a@example.com")).toBe("Enter a valid email address.");
    expect(validateNewEmail(" A@Example.com ", "a@example.com")).toBe("That's already your email.");
    expect(validateNewEmail("b@example.com", "a@example.com")).toBeUndefined();
  });
});

describe("emailChangeErrorFor", () => {
  it("words Supabase's errors without its own text", () => {
    expect(emailChangeErrorFor({ code: "email_exists" })).toBe(
      "That email already has an account.",
    );
    expect(emailChangeErrorFor({ code: "over_email_send_rate_limit" })).toMatch(/Too many tries/);
    expect(emailChangeErrorFor({ status: 429 })).toMatch(/Too many tries/);
    expect(emailChangeErrorFor(new Error("raw supabase text"))).toBe(
      "Something went wrong. Try again.",
    );
  });
});

describe("validatePasswordChange", () => {
  it("passes a complete, different, matching change", () => {
    expect(validatePasswordChange("old-secret", "new-secret", "new-secret")).toEqual({});
  });

  it("puts each problem under its field", () => {
    expect(validatePasswordChange("", "short", "short")).toEqual({
      current: "Enter your current password.",
      next: "Use at least 8 characters.",
    });
    expect(validatePasswordChange("same-secret", "same-secret", "same-secret")).toEqual({
      next: "Choose a different password.",
    });
    expect(validatePasswordChange("old-secret", "new-secret", "new-secrex")).toEqual({
      confirm: "These passwords don't match.",
    });
    expect(hasPasswordErrors({})).toBe(false);
    expect(hasPasswordErrors({ confirm: "x" })).toBe(true);
  });
});

describe("passwordChangeErrorFor", () => {
  it("blames the field the error is about", () => {
    expect(passwordChangeErrorFor({ code: "invalid_credentials" })).toEqual({
      current: "That isn't your current password.",
    });
    expect(passwordChangeErrorFor({ code: "same_password" })).toEqual({
      next: "Choose a different password.",
    });
    expect(passwordChangeErrorFor({ code: "weak_password" })).toEqual({
      next: "Choose a stronger password.",
    });
    expect(passwordChangeErrorFor(null)).toEqual({ confirm: "Something went wrong. Try again." });
  });
});
