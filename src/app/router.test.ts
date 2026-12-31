import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONNECT_APP_PATH,
  generatePageKey,
  routeState,
  routeToUrl,
  templateChatPageKey,
  withHistoryState,
  urlToRoute,
  type Route,
} from "./router";

const parse = (url: string): Route => {
  const u = new URL(url, "http://localhost");
  return urlToRoute(u.pathname, u.search);
};

describe("Generate routes (PROMPT §11.1)", () => {
  it("reads /generate as a new chat", () => {
    expect(parse("/generate")).toEqual({ name: "generate" });
    expect(routeToUrl({ name: "generate" })).toBe("/generate");
  });

  it("reads a saved chat at /generate/c/<id>", () => {
    expect(parse("/generate/c/abc-123")).toEqual({ name: "generate", threadId: "abc-123" });
    expect(routeToUrl({ name: "generate", threadId: "abc-123" })).toBe("/generate/c/abc-123");
  });

  it("reads /generate/c with no id as a new chat", () => {
    expect(parse("/generate/c")).toEqual({ name: "generate", templateId: undefined });
  });

  it("reads History with its filters", () => {
    expect(parse("/generate/history")).toEqual({
      name: "generateHistory",
      platform: undefined,
      q: undefined,
    });
    expect(parse("/generate/history?platform=linkedin&q=hiring")).toEqual({
      name: "generateHistory",
      platform: "linkedin",
      q: "hiring",
    });
  });

  it("reads an unknown History platform as no filter, like the portal", () => {
    expect(parse("/generate/history?platform=myspace")).toEqual({
      name: "generateHistory",
      platform: undefined,
      q: undefined,
    });
  });

  it("writes History's filters only when set", () => {
    expect(routeToUrl({ name: "generateHistory" })).toBe("/generate/history");
    expect(routeToUrl({ name: "generateHistory", platform: "instagram" })).toBe(
      "/generate/history?platform=instagram",
    );
    expect(routeToUrl({ name: "generateHistory", q: "open house" })).toBe(
      "/generate/history?q=open+house",
    );
  });

  it("keys a saved chat's page by its id and every new chat's page as one", () => {
    expect(generatePageKey({ name: "generate" })).toBe("new");
    expect(generatePageKey({ name: "generate", threadId: "abc" })).toBe("chat:abc");
    // A chat id can never pose as the new-chat key.
    expect(generatePageKey({ name: "generate", threadId: "new" })).toBe("chat:new");
  });

  it("keeps the new chat's key through its own replace after the first save", () => {
    const saved: Route = { name: "generate", threadId: "abc", savedInPlace: true };
    expect(generatePageKey(saved)).toBe("new");
    // The marker never reaches the address, so a reload or back and
    // forward reads the chat's own key.
    const url = routeToUrl(saved);
    expect(url).toBe("/generate/c/abc");
    const reloaded = parse(url);
    expect(reloaded).toEqual({ name: "generate", threadId: "abc" });
    expect(reloaded.name === "generate" && generatePageKey(reloaded)).toBe("chat:abc");
  });

  it("round-trips every Generate route", () => {
    const routes: Route[] = [
      { name: "generate" },
      { name: "generate", threadId: "chat" },
      { name: "generateHistory" },
      { name: "generateHistory", platform: "facebook", q: "sale" },
    ];
    for (const route of routes) {
      const url = routeToUrl(route);
      expect(routeToUrl(parse(url))).toBe(url);
    }
  });
});

describe("routeState", () => {
  it("makes a repeat navigation with the same route object a new state", () => {
    // The sidebar's items hand over one constant route on every click.
    const sidebarGenerate: Route = { name: "generate" };
    const first = routeState(sidebarGenerate);
    const second = routeState(sidebarGenerate);
    expect(first).not.toBe(sidebarGenerate);
    expect(second).not.toBe(first);
    expect(second).toEqual(sidebarGenerate);
  });
});

describe("Template chat routes (Template chat PROMPT §12.1)", () => {
  it("opens the fill page for every template chat address, a saved thread's included", () => {
    // The template chat is hidden (new brand, PLAN.md judgement calls 1 and 8).
    for (const url of [
      "/templates/t-1/chat",
      "/templates/t-1/chat/c-9",
      "/templates/t-1/chat/c-9?edit=d-2&field=apply_link",
      "/templates/t-1/chat?edit=d-2",
    ]) {
      const [path, qs = ""] = url.split("?");
      const route = urlToRoute(path, qs ? `?${qs}` : "");
      expect(route).toEqual({ name: "template", templateId: "t-1" });
      expect(routeToUrl(route)).toBe("/templates/t-1");
    }
  });

  it("still writes a template chat's own address, for the page kept until cleanup", () => {
    expect(routeToUrl({ name: "templateChat", templateId: "t-1" })).toBe("/templates/t-1/chat");
    expect(
      routeToUrl({
        name: "templateChat",
        templateId: "t-1",
        threadId: "c-9",
        edit: "d-2",
        field: "apply_link",
      }),
    ).toBe("/templates/t-1/chat/c-9?edit=d-2&field=apply_link");
    expect(urlToRoute("/templates/t-1", "")).toEqual({ name: "template", templateId: "t-1" });
    expect(urlToRoute("/templates/t-1/bulk", "")).toEqual({ name: "bulk", templateId: "t-1" });
  });

  it("keys the page per template and chat, through the first save and Edit details", () => {
    const key = (r: Parameters<typeof templateChatPageKey>[0]) => templateChatPageKey(r);
    const fresh = key({ name: "templateChat", templateId: "t-1" });
    expect(
      key({ name: "templateChat", templateId: "t-1", threadId: "c", savedInPlace: true }),
    ).toBe(fresh);
    expect(key({ name: "templateChat", templateId: "t-1", threadId: "c" })).not.toBe(fresh);
    expect(key({ name: "templateChat", templateId: "t-1", threadId: "c", edit: "d" })).toBe(
      key({ name: "templateChat", templateId: "t-1", threadId: "c" }),
    );
    expect(key({ name: "templateChat", templateId: "t-2" })).not.toBe(fresh);
  });
});

describe("withHistoryState", () => {
  it("restores savedInPlace on a chat's address from its history entry, and nothing else", () => {
    const chat = urlToRoute("/generate/c/c-1", "");
    expect(withHistoryState(chat, { savedInPlace: true })).toMatchObject({ savedInPlace: true });
    expect(withHistoryState(chat, null)).toBe(chat);
    const portal = urlToRoute("/templates", "");
    expect(withHistoryState(portal, { savedInPlace: true })).toBe(portal);
    const fresh = urlToRoute("/generate", "");
    expect(withHistoryState(fresh, { savedInPlace: true })).toBe(fresh);
  });
});

describe("the approval page's address (0057)", () => {
  it("keeps its id, so the router's rewrite changes nothing", () => {
    const url = "/oauth/consent?authorization_id=aBcD-1234_efgh";
    expect(parse(url)).toEqual({ name: "connectApp", authorizationId: "aBcD-1234_efgh" });
    expect(routeToUrl(parse(url))).toBe(url);
  });

  it("drops anything else on the address", () => {
    expect(routeToUrl(parse("/oauth/consent?authorization_id=abc&next=https://example.com"))).toBe(
      "/oauth/consent?authorization_id=abc",
    );
  });

  it("is still the approval page with no id, which reads as expired there", () => {
    expect(parse("/oauth/consent")).toEqual({ name: "connectApp", authorizationId: "" });
  });

  it("answers at that address alone, the one other sites are kept from framing", () => {
    const { headers } = JSON.parse(readFileSync("vercel.json", "utf8")) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    expect(headers).toEqual([
      {
        source: CONNECT_APP_PATH,
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ]);
    for (const other of ["/oauth/consent/", "//oauth/consent", "/oauth//consent", "/oauth"]) {
      expect(urlToRoute(other, "?authorization_id=abc")).toEqual({ name: "portal" });
    }
    expect(urlToRoute("/oauth/consent/x", "?authorization_id=abc")).toEqual({ name: "portal" });
  });
});

describe("the dev-only /dev/connect route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("resolves a state in a development build and maps back to its address", () => {
    vi.stubEnv("DEV", true);
    const url = "/dev/connect?view=offAdmin&app=local";
    expect(parse(url)).toEqual({
      name: "devConnect",
      view: "offAdmin",
      app: "local",
      error: undefined,
    });
    expect(routeToUrl(parse(url))).toBe(url);
    expect(routeToUrl({ name: "devConnect" })).toBe("/dev/connect");
  });

  it("falls back to the gallery in a production build", () => {
    vi.stubEnv("DEV", false);
    expect(urlToRoute("/dev/connect", "?view=ready")).toEqual({ name: "portal" });
  });
});

describe("the dev-only /dev/ui route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("resolves in a development build and maps back to its address", () => {
    vi.stubEnv("DEV", true);
    expect(urlToRoute("/dev/ui", "")).toEqual({ name: "devUi" });
    expect(routeToUrl({ name: "devUi" })).toBe("/dev/ui");
  });

  it("falls back to the gallery in a production build", () => {
    vi.stubEnv("DEV", false);
    expect(urlToRoute("/dev/ui", "")).toEqual({ name: "portal" });
  });
});

describe("the dev-only /dev/render route", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("resolves a fixture and its variant in a development build", () => {
    vi.stubEnv("DEV", true);
    expect(urlToRoute("/dev/render/starter-launch-01", "?variant=dark")).toEqual({
      name: "devRender",
      fixture: "starter-launch-01",
      variant: "dark",
    });
    expect(urlToRoute("/dev/render/gtm-composer", "")).toEqual({
      name: "devRender",
      fixture: "gtm-composer",
      variant: undefined,
    });
    expect(routeToUrl({ name: "devRender", fixture: "starter-launch-01", variant: "dark" })).toBe(
      "/dev/render/starter-launch-01?variant=dark",
    );
    expect(routeToUrl({ name: "devRender", fixture: "gtm-composer" })).toBe(
      "/dev/render/gtm-composer",
    );
  });

  it("needs a fixture name", () => {
    vi.stubEnv("DEV", true);
    expect(urlToRoute("/dev/render", "")).toEqual({ name: "portal" });
  });

  it("falls back to the gallery in a production build", () => {
    vi.stubEnv("DEV", false);
    expect(urlToRoute("/dev/render/starter-launch-01", "")).toEqual({ name: "portal" });
  });
});

describe("Builder routes (size families, Phase 2)", () => {
  it("carries the create-a-version handoff: the reflow target and the source", () => {
    const route: Route = {
      name: "builder",
      templateId: "copy",
      reflow: "1080x1920",
      family: "src",
    };
    expect(routeToUrl(route)).toBe("/template-builder/copy?reflow=1080x1920&family=src");
    expect(parse("/template-builder/copy?reflow=1080x1920&family=src")).toEqual(route);
  });

  it("builds a plain builder address without either", () => {
    expect(routeToUrl({ name: "builder", templateId: "t1" })).toBe("/template-builder/t1");
    expect(parse("/template-builder/t1")).toEqual({
      name: "builder",
      templateId: "t1",
      reflow: undefined,
      family: undefined,
    });
  });
});
