import { describe, expect, it } from "vitest";
import { toPublicPage, toPublicWorkspace } from "./client";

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

// The link's own page (migration 0053). A function deployed before 0053, or
// a link with no page of its own, sends none.
describe("toPublicPage", () => {
  it("reads the words and the colors", () => {
    expect(
      toPublicPage({
        heading: " Share that you're speaking ",
        message: "Add your name.\n\nThen post it.",
        pageColor: "#0b1f3a",
        stageColor: "#F4EFE6",
        buttonColor: "#C8102E",
      }),
    ).toEqual({
      heading: "Share that you're speaking",
      message: "Add your name.\n\nThen post it.",
      pageColor: "#0B1F3A",
      stageColor: "#F4EFE6",
      buttonColor: "#C8102E",
    });
  });

  it("leaves out colors that are not #RRGGBB and words that are not text", () => {
    expect(
      toPublicPage({
        heading: 7,
        message: "Post it.",
        pageColor: "red",
        stageColor: "#FFF",
        buttonColor: "url(https://evil.example)",
      }),
    ).toEqual({
      heading: null,
      message: "Post it.",
      pageColor: null,
      stageColor: null,
      buttonColor: null,
    });
  });

  it("holds the words to the page's limits", () => {
    expect(toPublicPage({ heading: "h".repeat(200) })?.heading).toHaveLength(80);
    expect(toPublicPage({ message: "m".repeat(400) })?.message).toHaveLength(280);
  });

  it("is null with nothing to show, or no page at all", () => {
    expect(toPublicPage(undefined)).toBeNull();
    expect(toPublicPage(null)).toBeNull();
    expect(toPublicPage([])).toBeNull();
    expect(toPublicPage({ heading: "  ", pageColor: "nope" })).toBeNull();
  });
});
