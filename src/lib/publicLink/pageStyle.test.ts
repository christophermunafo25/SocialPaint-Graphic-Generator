import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as app from "./pageStyle";
// The Deno copy, imported without its extension so tsc accepts it. Every
// case below runs against both, and the files must match byte for byte.
import * as deno from "../../../supabase/functions/_shared/publicPage";

const LOGO_ID = "3f2c9a1e-5b6d-4e7f-8a9b-0c1d2e3f4a5b";

describe("the two copies", () => {
  it("are byte-identical", () => {
    const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)));
    expect(
      read("./pageStyle.ts").equals(read("../../../supabase/functions/_shared/publicPage.ts")),
    ).toBe(true);
  });
});

describe.each([
  ["app", app],
  ["deno", deno],
])("%s", (_name, lib) => {
  describe("parsePageStyle", () => {
    it("clears on null or absent", () => {
      expect(lib.parsePageStyle(null)).toEqual({ style: null });
      expect(lib.parsePageStyle(undefined)).toEqual({ style: null });
    });

    it("keeps each setting in shape, colors upper case", () => {
      expect(
        lib.parsePageStyle({
          logo: LOGO_ID.toUpperCase(),
          pageColor: "#0b1f3a",
          stageColor: "#F4EFE6",
          buttonColor: "#c8102e",
        }),
      ).toEqual({
        style: {
          logo: LOGO_ID,
          pageColor: "#0B1F3A",
          stageColor: "#F4EFE6",
          buttonColor: "#C8102E",
        },
      });
    });

    it("leaves out unset keys and the default logo", () => {
      expect(lib.parsePageStyle({ logo: "primary", pageColor: null })).toEqual({ style: null });
      expect(lib.parsePageStyle({ logo: "name" })).toEqual({ style: { logo: "name" } });
      expect(lib.parsePageStyle({ logo: "none" })).toEqual({ style: { logo: "none" } });
    });

    it("refuses what is not a page style", () => {
      expect(lib.parsePageStyle([])).toHaveProperty("error");
      expect(lib.parsePageStyle("#000000")).toHaveProperty("error");
      expect(lib.parsePageStyle({ logo: "banner" })).toHaveProperty("error");
      expect(lib.parsePageStyle({ logo: 4 })).toHaveProperty("error");
      expect(lib.parsePageStyle({ pageColor: "red" })).toHaveProperty("error");
      expect(lib.parsePageStyle({ pageColor: "#fff" })).toHaveProperty("error");
      expect(lib.parsePageStyle({ buttonColor: "#12345678" })).toHaveProperty("error");
    });

    it("refuses an unknown setting without echoing it", () => {
      const result = lib.parsePageStyle({ "<script>": "#000000" });
      expect(result).toHaveProperty("error");
      expect(JSON.stringify(result)).not.toContain("script");
    });
  });

  describe("readPageStyle", () => {
    it("keeps what is in shape and drops the rest", () => {
      expect(
        lib.readPageStyle({
          logo: "banner",
          pageColor: "#0b1f3a",
          stageColor: "url(evil)",
          buttonColor: 7,
          extra: "#FFFFFF",
        }),
      ).toEqual({ pageColor: "#0B1F3A" });
    });

    it("is null when nothing is left, or nothing was there", () => {
      expect(lib.readPageStyle(null)).toBeNull();
      expect(lib.readPageStyle({})).toBeNull();
      expect(lib.readPageStyle({ logo: "primary" })).toBeNull();
      expect(lib.readPageStyle(["#000000"])).toBeNull();
      expect(lib.readPageStyle("#000000")).toBeNull();
    });
  });

  describe("parsePageText", () => {
    it("puts a heading on one line and trims it", () => {
      expect(lib.parsePageText("  Share  that you're\nspeaking ", "heading")).toEqual({
        text: "Share that you're speaking",
      });
    });

    it("keeps a message's line breaks, at most one empty line in a row", () => {
      expect(lib.parsePageText("Add your name.\r\n\r\n\r\n\r\nThen post it.  ", "message")).toEqual(
        { text: "Add your name.\n\nThen post it." },
      );
    });

    it("clears on null, absent or blank", () => {
      expect(lib.parsePageText(null, "heading")).toEqual({ text: null });
      expect(lib.parsePageText(undefined, "message")).toEqual({ text: null });
      expect(lib.parsePageText("   \n ", "message")).toEqual({ text: null });
    });

    it("refuses words past the limit rather than cutting them", () => {
      expect(lib.parsePageText("h".repeat(80), "heading")).toEqual({ text: "h".repeat(80) });
      expect(lib.parsePageText("h".repeat(81), "heading")).toHaveProperty("error");
      expect(lib.parsePageText("m".repeat(280), "message")).toEqual({ text: "m".repeat(280) });
      expect(lib.parsePageText("m".repeat(281), "message")).toHaveProperty("error");
      expect(lib.parsePageText(42, "heading")).toHaveProperty("error");
    });

    it("counts characters as people do", () => {
      // 80 four-byte characters are 160 UTF-16 units and still 80 characters.
      const wide = "\u{1F600}".repeat(80);
      expect(lib.parsePageText(wide, "heading")).toEqual({ text: wide });
    });
  });

  describe("readPageText", () => {
    it("tidies and cuts to the limit without splitting a character", () => {
      expect(lib.readPageText(" Hello\nthere ", "heading")).toBe("Hello there");
      expect(lib.readPageText("\u{1F600}".repeat(90), "heading")).toBe("\u{1F600}".repeat(80));
      expect(lib.readPageText("x".repeat(300), "message")).toHaveLength(280);
    });

    it("is null for blank or anything that is not text", () => {
      expect(lib.readPageText("  ", "message")).toBeNull();
      expect(lib.readPageText(null, "heading")).toBeNull();
      expect(lib.readPageText({ text: "hi" }, "heading")).toBeNull();
    });
  });
});
