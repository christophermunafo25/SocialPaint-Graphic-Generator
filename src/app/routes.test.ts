import { describe, expect, it } from "vitest";
import {
  resolveSettingsSection,
  settingsSectionsFor,
} from "./components/admin/settings/settingsSections";
import { routeToUrl, screenFor, urlToRoute, type SettingsSection } from "./router";

/** What an address shows a role: the screen, and for Settings the section
 * it lands on. The new look must keep every address reachable, and a member
 * must reach exactly what they reached before (PHASE-3.md §3). */
function lands(url: string, role: "admin" | "member", canSwitchWorkspace = false): string {
  const [path, query = ""] = url.split("?");
  const route = urlToRoute(path, query ? `?${query}` : "");
  const screen = screenFor(route, role);
  if (screen !== "settings" || route.name !== "settings") return screen;
  return `settings/${resolveSettingsSection(route.section, { role, canSwitchWorkspace })}`;
}

const TABLE: Array<[url: string, admin: string, member: string]> = [
  ["/", "portal", "portal"],
  ["/templates", "portal", "portal"],
  ["/templates?platform=instagram&q=hiring", "portal", "portal"],
  ["/templates/t1", "template", "template"],
  // The template chat is hidden (new brand, PLAN.md judgement calls 1 and
  // 8): its addresses open the fill page.
  ["/templates/t1/chat", "template", "template"],
  ["/templates/t1/chat/c1", "template", "template"],
  ["/templates/t1/bulk", "bulk", "portal"],
  ["/generate", "generate", "generate"],
  ["/generate/c/c1", "generate", "generate"],
  ["/generate/history", "generateHistory", "generateHistory"],
  ["/template-builder", "adminTemplates", "portal"],
  ["/template-builder/new", "builder", "portal"],
  ["/template-builder/start", "newTemplate", "portal"],
  ["/template-builder/t1", "builder", "portal"],
  ["/template-builder/t1/overview", "templateHub", "portal"],
  ["/template-builder/t1/links/new", "templateLink", "portal"],
  ["/template-builder/t1/links/l1", "templateLink", "portal"],
  ["/template-builder?size=1080x1350&sort=name&view=list", "adminTemplates", "portal"],
  ["/insights", "dashboard", "portal"],
  ["/brand-studio", "brandStudio", "portal"],
  ["/brand-studio/colors", "brandStudio", "portal"],
  ["/onboarding", "onboarding", "onboarding"],
  // An app asking to connect asks whoever is signed in.
  ["/oauth/consent?authorization_id=abc123", "connectApp", "connectApp"],
  ["/settings", "settings/workspace", "settings/account"],
  ["/settings/workspace", "settings/workspace", "settings/account"],
  ["/settings/people", "settings/people", "settings/account"],
  ["/settings/integrations", "settings/integrations", "settings/account"],
  ["/settings/usage", "settings/usage", "settings/account"],
  ["/settings/sharing", "settings/sharing", "settings/account"],
  ["/settings/account", "settings/account", "settings/account"],
  ["/settings/advanced", "settings/advanced", "settings/account"],
  ["/settings/nonsense", "settings/workspace", "settings/account"],
  // People moved into Settings: the old addresses land on its section.
  ["/people", "settings/people", "settings/account"],
  ["/settings/team", "settings/people", "settings/account"],
  ["/somewhere-else", "portal", "portal"],
];

describe("every address, for each role", () => {
  it.each(TABLE)("%s shows an admin %s and a member %s", (url, admin, member) => {
    expect(lands(url, "admin")).toBe(admin);
    expect(lands(url, "member")).toBe(member);
  });

  it("keeps the library's filters in its address, and drops what it does not know", () => {
    const url = "/template-builder?size=1080x1350&status=draft&sort=name&view=list";
    const [path, query] = url.split("?");
    expect(routeToUrl(urlToRoute(path, `?${query}`))).toBe(url);
    expect(
      routeToUrl(
        urlToRoute("/template-builder", "?use=Hiring&size=big&status=gone&sort=loud&view=table"),
      ),
    ).toBe("/template-builder");
    expect(routeToUrl({ name: "templateHub", templateId: "t1" })).toBe(
      "/template-builder/t1/overview",
    );
    expect(routeToUrl({ name: "templateLink", templateId: "t1", linkId: null })).toBe(
      "/template-builder/t1/links/new",
    );
    expect(urlToRoute("/template-builder/t1/links/l1", "")).toEqual({
      name: "templateLink",
      templateId: "t1",
      linkId: "l1",
    });
  });

  it("rewrites the old People addresses to Settings › People", () => {
    expect(routeToUrl(urlToRoute("/people", ""))).toBe("/settings/people");
    expect(routeToUrl(urlToRoute("/settings/team", ""))).toBe("/settings/people");
  });
});

describe("the Settings rail, for each role", () => {
  const keys = (role: "admin" | "member", canSwitchWorkspace = false): SettingsSection[] =>
    settingsSectionsFor({ role, canSwitchWorkspace }).map((s) => s.key);

  it("shows an admin every section in the Settings nav's order (43:2732)", () => {
    expect(keys("admin")).toEqual([
      "workspace",
      "people",
      "sharing",
      "integrations",
      "usage",
      "account",
      "advanced",
    ]);
  });

  it("shows an admin the same rail whether or not they can switch", () => {
    expect(keys("admin", true)).toEqual(keys("admin"));
  });

  it("shows a member with one workspace Account alone", () => {
    expect(keys("member")).toEqual(["account"]);
  });

  it("shows a member who can switch workspaces Workspace too", () => {
    expect(keys("member", true)).toEqual(["workspace", "account"]);
  });

  it("lands a member who can switch on Account, and lets them open Workspace", () => {
    expect(lands("/settings", "member", true)).toBe("settings/account");
    expect(lands("/settings/workspace", "member", true)).toBe("settings/workspace");
    expect(lands("/settings/people", "member", true)).toBe("settings/account");
  });
});
