import { describe, expect, it } from "vitest";
import { displayNameFor, nameFromEmail, personInitials } from "./names";

describe("nameFromEmail", () => {
  it("turns the local part into words", () => {
    expect(nameFromEmail("cj.munafo@example.com")).toBe("Cj Munafo");
    expect(nameFromEmail("jordan_lee-2@example.com")).toBe("Jordan Lee 2");
  });
});

describe("displayNameFor", () => {
  it("shows the name the person set", () => {
    expect(displayNameFor("Jordan Lee", "jl@example.com")).toBe("Jordan Lee");
    expect(displayNameFor("  Jordan Lee ", "jl@example.com")).toBe("Jordan Lee");
  });

  it("names them from their email when they set none", () => {
    expect(displayNameFor(null, "cj.munafo@example.com")).toBe("Cj Munafo");
    expect(displayNameFor("   ", "cj.munafo@example.com")).toBe("Cj Munafo");
  });

  it("treats the sign-up default, the email's local part, as unset", () => {
    expect(displayNameFor("cj.munafo", "cj.munafo@example.com")).toBe("Cj Munafo");
  });
});

describe("personInitials", () => {
  it("takes the first letters of the first two names", () => {
    expect(personInitials("Jordan Lee", "x@example.com")).toBe("JL");
    expect(personInitials("ana maria lopez", "x@example.com")).toBe("AM");
  });

  it("takes two letters of one name, or of the email", () => {
    expect(personInitials("Prince", "x@example.com")).toBe("PR");
    expect(personInitials(null, "cj.munafo@example.com")).toBe("CJ");
    expect(personInitials("", "")).toBe("");
  });
});
