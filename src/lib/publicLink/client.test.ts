import { describe, expect, it } from "vitest";
import { toPublicWorkspace } from "./client";

// The public page's header reads the payload's workspace (premium polish
// D19). A function deployed before the header sends none.
describe("toPublicWorkspace", () => {
  it("reads the name and the logo with the surfaces its tag names", () => {
    expect(
      toPublicWorkspace({
        name: " Acme Studios ",
        logo: { url: "https://x.test/logo.png", surfaces: ["light"] },
      }),
    ).toEqual({
      name: "Acme Studios",
      logo: { url: "https://x.test/logo.png", surfaces: ["light"] },
    });
  });

  it("reads an untagged or oddly tagged logo as one for both surfaces", () => {
    for (const surfaces of [undefined, [], ["sepia"]]) {
      expect(
        toPublicWorkspace({ name: "Acme", logo: { url: "u", surfaces } })?.logo?.surfaces,
      ).toEqual(["dark", "light"]);
    }
  });

  it("leaves out a logo with no picture, and keeps the name", () => {
    expect(toPublicWorkspace({ name: "Acme", logo: { url: "" } })).toEqual({
      name: "Acme",
      logo: null,
    });
    expect(toPublicWorkspace({ name: "Acme", logo: "logo.png" })).toEqual({
      name: "Acme",
      logo: null,
    });
  });

  it("is null with nothing to show, or no workspace at all", () => {
    expect(toPublicWorkspace(undefined)).toBeNull();
    expect(toPublicWorkspace(null)).toBeNull();
    expect(toPublicWorkspace({ name: "  ", logo: null })).toBeNull();
    expect(toPublicWorkspace({ name: 42, logo: { url: 7 } })).toBeNull();
  });
});
