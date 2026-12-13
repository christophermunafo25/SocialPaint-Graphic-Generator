import { describe, expect, it, vi } from "vitest";
import { libraryRoute, rememberLibrary } from "./libraryReturn";

describe("libraryRoute", () => {
  it("is the bare library until the library has been shown", async () => {
    // The module fresh, as a page load has it, whatever ran before.
    vi.resetModules();
    const fresh = await import("./libraryReturn");
    expect(fresh.libraryRoute("c1")).toEqual({ name: "adminTemplates" });
  });

  it("returns the list as it was left in the same workspace", () => {
    rememberLibrary("c1", { name: "adminTemplates", status: "draft", q: "summer" });
    expect(libraryRoute("c1")).toEqual({ name: "adminTemplates", status: "draft", q: "summer" });
  });

  it("leaves another workspace's search and filters behind", () => {
    rememberLibrary("c1", { name: "adminTemplates", q: "summer" });
    expect(libraryRoute("c2")).toEqual({ name: "adminTemplates" });
    expect(libraryRoute(undefined)).toEqual({ name: "adminTemplates" });
  });
});
