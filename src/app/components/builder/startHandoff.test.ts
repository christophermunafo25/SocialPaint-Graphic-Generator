import { afterEach, describe, expect, it } from "vitest";
import {
  clearFormMode,
  clearStart,
  handOffStart,
  openInForm,
  peekFormMode,
  peekStart,
} from "./startHandoff";

afterEach(() => {
  clearStart();
});

describe("the start handoff", () => {
  it("holds a start until the builder clears it, however often it is read", () => {
    expect(peekStart()).toBeNull();
    handOffStart({ kind: "blank", size: { width: 1080, height: 1350 } });
    expect(peekStart()).toEqual({ kind: "blank", size: { width: 1080, height: 1350 } });
    // A second render reads the same start.
    expect(peekStart()?.kind).toBe("blank");
    clearStart();
    expect(peekStart()).toBeNull();
  });

  it("keeps only the latest start", () => {
    handOffStart({ kind: "blank", size: { width: 1080, height: 1080 } });
    handOffStart({ kind: "blank", size: { width: 1080, height: 1920 } });
    expect(peekStart()).toEqual({ kind: "blank", size: { width: 1080, height: 1920 } });
  });
});

describe("Edit form's handoff", () => {
  it("opens the named template on Form once, and no other template", () => {
    expect(peekFormMode("t1")).toBe(false);
    openInForm("t1");
    expect(peekFormMode("t2")).toBe(false);
    expect(peekFormMode(null)).toBe(false);
    expect(peekFormMode("t1")).toBe(true);
    clearFormMode();
    expect(peekFormMode("t1")).toBe(false);
  });
});
