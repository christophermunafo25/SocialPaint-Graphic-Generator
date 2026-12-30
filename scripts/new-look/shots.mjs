#!/usr/bin/env node
/* Screenshot loop for the new look. See docs/design/new-look/README.md.
 *
 *   node scripts/new-look/shots.mjs capture <dir> [--only a,b] [--themes light,dark] [--widths 1440,1024,390] [--no-popups] [--collapsed] [--height N] [--base URL]
 *   node scripts/new-look/shots.mjs compare <beforeDir> <afterDir> [outDir]
 *   node scripts/new-look/shots.mjs compare-image <a.png> <b.png> <out.png>
 *   node scripts/new-look/shots.mjs boards <dir> [--base URL]
 *   node scripts/new-look/shots.mjs props <file.json> [--names earlier.json] [--base URL]
 *   node scripts/new-look/shots.mjs props-compare <a.json> <b.json>
 *   node scripts/new-look/shots.mjs a11y <report.json> [--only a,b] [--themes light,dark] [--width 1440] [--tabs 60]
 *   node scripts/new-look/shots.mjs fit <report.json> [--only a,b] [--widths 1440,1024,390] [--themes light,dark] [--fail]
 *   node scripts/new-look/shots.mjs fit-compare <before.json> <after.json>
 *
 * capture and props start their own Vite dev server on the local backend
 * (Supabase env blanked, so .env is ignored) unless --base points at one,
 * seed it with fixtures/dev-workspace.json (its clock pinned), and drive Chromium through
 * Playwright. Every route is saved full page at 1440, 1024 and 390 wide (or
 * --widths) in both themes, as <name>-<theme>-<width>.png (PHASE-9 §9 D9).
 * "onboarding" is the first screen of a browser with no workspace, and
 * "dev-ui" is the primitives sheet: the six component type pages, each 1600
 * wide, then the working sheet.
 *
 * A route's options hold a page in a state: `stall` freezes local store
 * calls in loading ("hang") or error ("fail") through src/lib/stores/local/
 * devStall.ts, `seed` edits the fixture's database first (the empty states),
 * `publicLink` answers the public page's Edge Function (a payload built from
 * the fixture, "logo" lending it a sample mark, or a 404 for the unavailable
 * state), `devImport` has the dev backend stand in for a workspace with Figma
 * and Canva connected,
 * `widths` limits the route, and `act` opens a dialog before the shot. At the widest width each
 * route also opens every menu, select and popover trigger it renders
 * ([aria-haspopup]) one at a time and saves <name>--popup-<n>-<theme>-<width>.png
 * (skip with --no-popups).
 *
 * At 1024 and wider the app frame scrolls Main's content, not the document,
 * so before each shot the window grows by the height that content hides and
 * the shot holds the whole page, the way a tall window shows it. A page that
 * scrolls itself (the Generate thread, History, the builder) keeps the
 * window's height. --collapsed starts every route with the sidebar
 * collapsed. --height N holds the window at N tall and shoots only what it
 * shows, the way a frame of the Figma file does (1053 for the shell gate).
 *
 * compare writes a heatmap per changed screen (changed pixels in magenta over
 * the dimmed new screen) and prints the share of pixels that moved. Both
 * compare the overlap of two images of different sizes, from the top left.
 * compare-image does it for any two images. boards saves each component's
 * Light and Dark panels on /dev/ui as <component>-light.png and
 * <component>-dark.png, so the /dev/ui gate can compare each with its Figma
 * export in docs/design/elevenlabs/reference/.
 * props snapshots every custom property at the root in both themes, so a
 * refactor can prove it changed no value.
 *
 * Needs `npx playwright install chromium` once. Set CHROMIUM_PATH to use a
 * Chromium that is already installed. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const fixture = JSON.parse(await readFile(path.join(here, "fixtures/dev-workspace.json"), "utf8"));
const devDb = fixture.localStorage["brand-portal-dev-db"];
const firstTemplate = devDb.templates[0].id;
// The fixture's Generate threads: a finished result, then a question.
const resultThread = devDb.generateThreads[0].id;
const questionThread = devDb.generateThreads[2].id;

/** The Creator list's first card: open its row menu, choose. */
async function openRowMenuItem(page, item) {
  await page.locator(".sp-tbcard .ui-rowmenu").first().click();
  await page.getByRole("menuitem", { name: item }).click();
}

/** The editor is open on the fixture's first template: select a layer by
 * its name in the Layers list. */
async function selectLayer(page, name) {
  await page.getByRole("button", { name, exact: true }).first().click();
}

/** New template is open (/template-builder/new hands over to it): choose a
 * way to start by its button, the last of that name (the composer's own
 * Upload button comes first). */
async function chooseStartPath(page, label) {
  const name = typeof label === "string" ? { name: label, exact: true } : { name: label };
  await page.getByRole("button", name).last().click();
}

/** A photo for a scene that has to pick one: the render harness's own. */
const SAMPLE_PHOTO = path.join(
  root,
  "test/fidelity/fixtures/feature-highlight-import/fill-d0a0cebeaac2.png",
);

/** A public link's page, from the empty form to its second step: the photo
 * picked and cropped, every entry made and the graphic downloaded. The
 * confetti and the toast are waited out, so the shot holds the page alone. */
async function downloadFromPublicLink(page) {
  await page.locator("input[type='file']").setInputFiles(SAMPLE_PHOTO);
  await page.getByRole("button", { name: "Apply crop" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  const entries = {
    Kicker: "Acme Studios",
    Eyebrow: "Out today",
    Headline: "Meet Acme Pro",
    Subhead: "One place for every post your team makes.",
    "Call to action": "See what's new",
  };
  for (const [label, words] of Object.entries(entries))
    await page.getByLabel(label, { exact: true }).fill(words);
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await page.getByRole("heading", { name: "Post caption" }).waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => !document.querySelector("body > canvas, .ui-toast"), null, {
    timeout: 30_000,
  });
}

/** Below 1024 a template opens in Quick edit, not the builder, and Create
 * templates offers no New template (L13), so the acts that drive either run
 * at the desktop widths only. */
const DESKTOP = [1440, 1024];

const ROUTES = [
  ["brand-templates", "/templates"],
  ["brand-templates-platform", "/templates?platform=instagram"],
  ["brand-templates-search", "/templates?q=launch"],
  ["template-fill", `/templates/${firstTemplate}`],
  // The Public links dialog over the fill page (ElevenLabs 6010:2777).
  [
    "template-fill-links",
    `/templates/${firstTemplate}`,
    {
      act: async (page) => {
        // Below 1024 Public link sits in the Phone header's More menu.
        const direct = page.getByRole("button", { name: "Public link", exact: true });
        if (await direct.isVisible()) return direct.click();
        await page.getByRole("button", { name: "More actions" }).click();
        await page.getByRole("menuitem", { name: "Public link" }).click();
      },
    },
  ],
  // The template chat is hidden (new brand Phase 4): its addresses open the
  // fill page, which "template-fill" already captures. Generate's editor
  // (the shared Details panel) is captured instead, opened from the result.
  ["generate", "/generate"],
  ["generate-history", "/generate/history"],
  ["generate-thread", `/generate/c/${resultThread}`],
  [
    "generate-edit",
    `/generate/c/${resultThread}`,
    // The Result card's Edit (Ghost Small, top right), which opens the editor.
    {
      act: (page) =>
        page.locator(".ui-result-card__tools button[aria-label^='Edit ']").first().click(),
    },
  ],
  ["generate-thread-question", `/generate/c/${questionThread}`],
  // The sign-in gate, rendered without Supabase (PHASE-8B §9 D8).
  ["auth-sign-in", "/dev/auth"],
  [
    "auth-sign-in-error",
    `/dev/auth?error=${encodeURIComponent("That email and password don’t match.")}`,
  ],
  ["auth-sign-up", "/dev/auth?view=signup"],
  [
    "auth-sign-up-error",
    `/dev/auth?view=signup&error=${encodeURIComponent("Use at least 8 characters.")}`,
  ],
  ["auth-reset", "/dev/auth?view=forgot"],
  ["auth-reset-sent", "/dev/auth?view=resetSent"],
  ["auth-check-email", "/dev/auth?view=checkEmail"],
  ["auth-new-password", "/dev/auth?view=setPassword"],
  ["auth-choose-password", "/dev/auth?view=choosePassword"],
  // The page that approves an outside app, without Supabase (0057).
  ["connect-ready", "/dev/connect?view=ready"],
  ["connect-ready-local", "/dev/connect?view=ready&app=local"],
  ["connect-off-admin", "/dev/connect?view=offAdmin"],
  ["connect-off-member", "/dev/connect?view=offMember"],
  ["connect-not-yours", "/dev/connect?view=notYours"],
  ["connect-refused", "/dev/connect?view=refused"],
  ["connect-expired", "/dev/connect?view=expired"],
  [
    "connect-error",
    `/dev/connect?error=${encodeURIComponent("That didn’t go through. Try again, or start again from Claude.")}`,
  ],
  ["template-builder", "/template-builder"],
  ["template-builder-list", "/template-builder?view=list"],
  ["new-template", "/template-builder/start"],
  ["template-hub", `/template-builder/${firstTemplate}/overview`],
  ["insights", "/insights"],
  ["brand-studio", "/brand-studio"],
  ["bs-colors", "/brand-studio/colors"],
  ["bs-logos", "/brand-studio/logos"],
  ["bs-fonts", "/brand-studio/typography"],
  ["bs-type-styles", "/brand-studio/type-styles"],
  ["bs-images", "/brand-studio/images"],
  ["bs-import", "/brand-studio/import"],
  // People lives in Settings; /people redirects there (new look, Phase 3).
  ["people-redirect", "/people"],
  ["settings-workspace", "/settings/workspace"],
  ["settings-people", "/settings/people"],
  ["settings-integrations", "/settings/integrations"],
  ["settings-usage", "/settings/usage"],
  ["settings-sharing", "/settings/sharing"],
  ["settings-account", "/settings/account"],
  ["settings-advanced", "/settings/advanced"],
  // Loading, empty and error (PHASE-9 §9 D9): the stores held, or the
  // fixture emptied.
  ["brand-templates-loading", "/templates", { stall: { "templates.*": "hang" } }],
  ["brand-templates-error", "/templates", { stall: { "templates.*": "fail" } }],
  ["brand-templates-empty", "/templates", { seed: (db) => (db.templates = []) }],
  ["template-fill-error", `/templates/${firstTemplate}`, { stall: { "templates.*": "fail" } }],
  ["generate-history-loading", "/generate/history", { stall: { "generateThreads.*": "hang" } }],
  ["generate-history-error", "/generate/history", { stall: { "generateThreads.*": "fail" } }],
  ["generate-history-empty", "/generate/history", { seed: (db) => (db.generateThreads = []) }],
  ["insights-loading", "/insights", { stall: { "usage.*": "hang" } }],
  ["insights-error", "/insights", { stall: { "usage.*": "fail" } }],
  ["insights-empty", "/insights", { seed: (db) => (db.usageEvents = []) }],
  ["brand-studio-loading", "/brand-studio", { stall: { "brandAssets.*": "hang" } }],
  ["settings-people-loading", "/settings/people", { stall: { "people.*": "hang" } }],
  ["settings-people-error", "/settings/people", { stall: { "people.*": "fail" } }],
  ["settings-usage-loading", "/settings/usage", { stall: { "usage.*": "hang" } }],
  ["settings-usage-error", "/settings/usage", { stall: { "usage.*": "fail" } }],
  ["settings-sharing-error", "/settings/sharing", { stall: { "publicLinks.*": "fail" } }],
  // The surfaces with no frames, which still render here (PHASE-9 §4.1).
  ["template-builder-loading", "/template-builder", { stall: { "templates.*": "hang" } }],
  ["template-builder-error", "/template-builder", { stall: { "templates.*": "fail" } }],
  ["template-builder-empty", "/template-builder", { seed: (db) => (db.templates = []) }],
  [
    "template-builder-delete",
    "/template-builder",
    { act: (page) => openRowMenuItem(page, "Delete") },
  ],
  // Make another size: Choose a size with the template's own size marked.
  [
    "template-builder-another-size",
    "/template-builder",
    { act: (page) => openRowMenuItem(page, "Make another size") },
  ],
  ["builder-editor", `/template-builder/${firstTemplate}`],
  // The editor's states (new brand, Phase 6b): an element selected, on
  // Design and on Field, an image, Preview, then Publish and Template
  // published.
  [
    "builder-editor-text",
    `/template-builder/${firstTemplate}`,
    {
      widths: DESKTOP,
      act: (page) => selectLayer(page, "Headline"),
    },
  ],
  [
    "builder-editor-field",
    `/template-builder/${firstTemplate}`,
    {
      widths: DESKTOP,
      act: async (page) => {
        await selectLayer(page, "Headline");
        await page.getByRole("radio", { name: "Form" }).last().click();
      },
    },
  ],
  [
    "builder-editor-image",
    `/template-builder/${firstTemplate}`,
    {
      widths: DESKTOP,
      act: (page) => selectLayer(page, "Product image"),
    },
  ],
  [
    "builder-editor-preview",
    `/template-builder/${firstTemplate}`,
    {
      widths: DESKTOP,
      act: (page) => page.getByRole("button", { name: "Preview", exact: true }).click(),
    },
  ],
  [
    "builder-editor-publish",
    `/template-builder/${firstTemplate}`,
    {
      widths: DESKTOP,
      act: (page) => page.getByRole("button", { name: /^Publish( changes)?$/ }).click(),
    },
  ],
  [
    "builder-editor-published",
    `/template-builder/${firstTemplate}`,
    {
      widths: DESKTOP,
      act: async (page) => {
        await page.getByRole("button", { name: /^Publish( changes)?$/ }).click();
        await page
          .getByRole("dialog", { name: "Publish template" })
          .getByRole("button", { name: /^Publish/ })
          .click();
        await page.getByRole("dialog", { name: "Template published" }).waitFor();
      },
    },
  ],
  // New template and the dialogs after it (new brand, Phase 6a). The dev
  // backend stands in for a workspace with Figma and Canva connected, so
  // the dialogs draw what their frames show. /template-builder/new with
  // nothing handed over opens the list with New template.
  ["builder-picker", "/template-builder/new", { devImport: "connected" }],
  [
    "builder-size-gallery",
    "/template-builder/new",
    {
      widths: DESKTOP,
      devImport: "connected",
      act: (page) => chooseStartPath(page, /^Custom size/),
    },
  ],
  [
    "builder-import-figma",
    "/template-builder/new",
    {
      widths: DESKTOP,
      devImport: "connected",
      act: (page) => chooseStartPath(page, "Figma frame"),
    },
  ],
  [
    "builder-import-canva",
    "/template-builder/new",
    {
      widths: DESKTOP,
      devImport: "connected",
      act: (page) => chooseStartPath(page, "Canva design"),
    },
  ],
  [
    "builder-auto-build",
    "/template-builder/new",
    {
      widths: DESKTOP,
      devImport: "connected",
      act: (page) => chooseStartPath(page, "Upload an image or PDF"),
    },
  ],
  [
    "builder-auto-build-building",
    "/template-builder/new",
    {
      widths: DESKTOP,
      devImport: "connected",
      stall: { "designImport.autoBuild": "hang" },
      act: async (page) => {
        await chooseStartPath(page, "Upload an image or PDF");
        await page.getByRole("radio", { name: "Figma link" }).click();
        await page
          .getByLabel("Design link")
          .fill("https://www.figma.com/design/acme/Brand?node-id=1-2");
        await page.getByRole("button", { name: "Build template" }).click();
      },
    },
  ],
  ["bulk-fill", `/templates/${firstTemplate}/bulk`],
  ["bulk-fill-error", `/templates/${firstTemplate}/bulk`, { stall: { "templates.*": "fail" } }],
  ["public-link", "/l/shots-link", { publicLink: "template" }],
  // A visitor's entry kept on this device: the status line over Download
  // (premium polish D19).
  [
    "public-link-saved",
    "/l/shots-link",
    {
      publicLink: "template",
      act: (page) => page.getByLabel("Headline", { exact: true }).fill("Meet Acme Pro"),
    },
  ],
  // The second step (D53): the caption, once the graphic is downloaded.
  ["public-link-caption", "/l/shots-link", { publicLink: "template", act: downloadFromPublicLink }],
  // The header with a logo, tagged for light surfaces (premium polish D19).
  ["public-link-logo", "/l/shots-link", { publicLink: "logo" }],
  // A link's own page (migration 0053): its words under the header, and its
  // page, stage and button colors, the theme held to the page color's.
  ["public-link-custom", "/l/shots-link", { publicLink: "custom" }],
  ["public-link-unavailable", "/l/shots-missing", { publicLink: "missing" }],
  // The phone tabs that replaced the navigation drawer (L13): Profile, and
  // Studio for admins. Both redirect on desktop, so they run below 1024.
  ["profile", "/profile", { widths: [390] }],
  ["studio", "/studio", { widths: [390] }],
  ["onboarding", "/templates", { fresh: true }],
  // Onboarding's steps on stand-in services (PHASE-8B §9 D8).
  ["onboarding-01-about-you", "/dev/onboarding?step=about"],
  ["onboarding-02-set-up-for", "/dev/onboarding?step=setupFor"],
  ["onboarding-03-your-team", "/dev/onboarding?step=team"],
  ["onboarding-04-first-up", "/dev/onboarding?step=firstUp"],
  ["onboarding-05-website", "/dev/onboarding?step=website"],
  ["onboarding-05b-add-your-brand", "/dev/onboarding?step=addBrand"],
  ["onboarding-06-pulling", "/dev/onboarding?step=pulling"],
  ["onboarding-07-your-brand", "/dev/onboarding?step=brand"],
  ["onboarding-08-invite", "/dev/onboarding?step=invite"],
  ["onboarding-09-ready", "/dev/onboarding?step=ready"],
  ["dev-ui", "/dev/ui"],
];

// ---------------------------------------------------------------- args
const [mode, ...rest] = process.argv.slice(2);
const flags = {};
const positional = [];
const BOOLEAN_FLAGS = new Set(["all", "no-popups", "collapsed", "fail"]);
for (let i = 0; i < rest.length; i++) {
  const name = rest[i].startsWith("--") ? rest[i].slice(2) : null;
  if (name && BOOLEAN_FLAGS.has(name)) flags[name] = true;
  else if (name) flags[name] = rest[++i];
  else positional.push(rest[i]);
}
const usage = () => {
  console.error("Usage: see the header of scripts/new-look/shots.mjs");
  process.exit(2);
};

// ---------------------------------------------------------------- server
async function withServer(fn) {
  if (flags.base) return fn(flags.base.replace(/\/$/, ""));
  const port = Number(flags.port ?? 4317);
  const base = `http://127.0.0.1:${port}`;
  const vite = path.join(root, "node_modules/vite/bin/vite.js");
  const child = spawn(
    process.execPath,
    [vite, "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    {
      cwd: root,
      env: { ...process.env, VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" },
      stdio: ["ignore", "ignore", "inherit"],
    },
  );
  try {
    const deadline = Date.now() + 60_000;
    for (;;) {
      try {
        if ((await fetch(base)).ok) break;
      } catch {
        /* not up yet */
      }
      if (Date.now() > deadline) throw new Error(`Dev server did not start on ${base}`);
      await new Promise((r) => setTimeout(r, 300));
    }
    return await fn(base);
  } finally {
    child.kill();
  }
}

const launch = () =>
  chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

// The public page's Edge Function answer: the fixture's first template and
// kit as the database rows the function returns, as one look (a link pinned
// to a colourway).
const snake = (o) =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), v]),
  );
function publicPayload(kind = "template") {
  const { fields, ...template } = devDb.templates[0];
  return {
    template: {
      ...snake(template),
      background_storage_path: null,
      variants: null,
      template_fields: fields.map((f, i) => ({ ...snake(f), sort_order: i })),
    },
    brandKit: snake(devDb.brandKits[0]),
    fontAssets: [],
    allowUploads: true,
    assetTtlSeconds: 300,
    // Whose page this is (premium polish D19). The fixture's workspace has no
    // logo, so "logo" and "custom" lend it a sample mark in its own ink.
    workspace: {
      name: devDb.companies[0].name,
      logo: kind === "logo" || kind === "custom" ? SAMPLE_LOGO : null,
    },
    // The link's own page (migration 0053), on "custom" only.
    page: kind === "custom" ? SAMPLE_PAGE : null,
  };
}

/** A link's own page for the custom shot: a heading and a two-line
 * message, a deep page with a lighter stage, and a warm button. */
const SAMPLE_PAGE = {
  heading: "Tell people you're speaking at Summit",
  message: "Add your name, title and photo, then download your graphic.\nIt's sized for LinkedIn.",
  pageColor: "#13233A",
  stageColor: "#1D3354",
  buttonColor: "#F2C14E",
};

/** A sample workspace mark for the header's logo shot, tagged for light
 * surfaces, so it sits on the light plate in both themes. */
const SAMPLE_LOGO = {
  url:
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="24" viewBox="0 0 144 24">' +
        '<rect x="0" y="2" width="20" height="20" rx="5" fill="#2F3B4C"/>' +
        '<text x="28" y="18" font-family="Helvetica, Arial, sans-serif" font-size="16" ' +
        'font-weight="700" fill="#2F3B4C">Acme Studios</text></svg>',
    ),
  surfaces: ["light"],
};

async function newContext(
  browser,
  theme,
  { fresh = false, stall, seed: edit, publicLink, devImport } = {},
  width = 1440,
) {
  const context = await browser.newContext({
    viewport: { width, height: flags.height ? Number(flags.height) : width < 768 ? 844 : 900 },
  });
  if (publicLink) {
    await context.route("**/functions/v1/**", (route) =>
      publicLink !== "missing" && route.request().url().endsWith("/public-template")
        ? route.fulfill({
            contentType: "application/json",
            body: JSON.stringify(publicPayload(publicLink)),
          })
        : route.fulfill({ status: publicLink !== "missing" ? 204 : 404, body: "" }),
    );
  }
  // The fixture's pinned "now" (seed-insights.mjs): Date stands still at it,
  // timers keep running, so Insights' rolling windows match between runs.
  if (fixture.pinnedClock) await context.clock.setFixedTime(new Date(fixture.pinnedClock));
  let seed = fresh ? {} : fixture.localStorage;
  if (edit) {
    const db = structuredClone(devDb);
    edit(db);
    seed = { ...seed, "brand-portal-dev-db": db };
  }
  const entries = Object.entries(seed).map(([k, v]) => [
    k,
    typeof v === "string" ? v : JSON.stringify(v),
  ]);
  await context.addInitScript(
    ({ entries, theme, stall, devImport, collapsed }) => {
      try {
        if (stall) sessionStorage.setItem("sp-dev-stall", JSON.stringify(stall));
        // The dev backend's stand-in for connected imports
        // (src/lib/stores/local/localStores.ts, devImportConnected).
        if (devImport) sessionStorage.setItem("sp-dev-design-import", devImport);
        if (sessionStorage.getItem("shots-seeded")) return;
        sessionStorage.setItem("shots-seeded", "1");
        for (const [k, v] of entries) localStorage.setItem(k, v);
        localStorage.setItem("sp-color-scheme", theme);
        // The sidebar's collapsed preference (layout/ChromeContext.tsx).
        if (collapsed) localStorage.setItem("sp-sidebar-collapsed", "1");
      } catch {
        /* a frame without storage */
      }
    },
    {
      entries,
      theme,
      stall: stall ?? null,
      devImport: devImport ?? null,
      collapsed: Boolean(flags.collapsed),
    },
  );
  return context;
}

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1200);
  await page.evaluate(async () => {
    // The dev backend banner (and its dev role switch) never shows in a
    // capture: by its attribute, or by its text in a build without it.
    for (const el of document.querySelectorAll("[data-dev-banner]")) el.style.display = "none";
    for (const el of document.querySelectorAll("[role=status]")) {
      if ((el.textContent ?? "").startsWith("Dev backend")) el.style.display = "none";
    }
    await document.fonts.ready;
  });
}

/** The app frame (layout/Page.tsx) scrolls the page inside the window
 * at 1024 and wider, so a full-page shot would stop at the window's foot.
 * Grow the window by what the content hides, until it hides nothing: the
 * frame then holds the whole page, as a window that tall would. The content
 * carries [data-frame-scroll]; it scrolls only in the frame's "scroll" kind
 * at desktop width, so narrow layouts, pages that scroll themselves and
 * pages outside the frame keep the window as it is. Sizes inside the
 * content tied to the window's height (the fill page's art and bulk fill's
 * preview cap themselves at a share of 100vh) are held first at what the
 * capture's own window gives them, so they don't grow with it. */
async function growToFrame(page) {
  if (flags.height) return;
  for (let pass = 0; pass < 4; pass++) {
    const hidden = await page.evaluate(() => {
      const el = document.querySelector("[data-frame-scroll]");
      if (!el) return 0;
      const { overflowY } = getComputedStyle(el);
      if (overflowY !== "auto" && overflowY !== "scroll") return 0;
      return Math.max(0, el.scrollHeight - el.clientHeight);
    });
    if (hidden <= 0) return;
    if (pass === 0) await holdWindowSizes(page);
    const { width, height } = page.viewportSize();
    await page.setViewportSize({ width, height: height + hidden });
    await page.waitForTimeout(400);
  }
}

/** Pins each size inside Main's content that a stylesheet rule or an inline
 * style writes in vh units (vh, dvh, svh, lvh, vmin, vmax) at its value
 * now, before growToFrame grows the window. */
async function holdWindowSizes(page) {
  await page.evaluate(() => {
    const content = document.querySelector("[data-frame-scroll]");
    if (!content) return;
    const props = ["width", "height", "min-width", "min-height", "max-width", "max-height"];
    const tied = /\d(?:[dsl]?vh|vmin|vmax)\b/;
    const hold = (el, prop) =>
      el.style.setProperty(prop, getComputedStyle(el).getPropertyValue(prop), "important");
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule) {
          const held = props.filter((p) => tied.test(rule.style.getPropertyValue(p)));
          if (held.length === 0) continue;
          let els = [];
          try {
            els = content.querySelectorAll(rule.selectorText);
          } catch {
            continue;
          }
          for (const el of els) for (const p of held) hold(el, p);
        } else if (rule.cssRules) {
          if (rule.media && !matchMedia(rule.media.mediaText).matches) continue;
          walk(rule.cssRules);
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch {
        // A stylesheet from another origin can't be read.
      }
    }
    for (const el of content.querySelectorAll("[style]")) {
      for (const p of props) if (tied.test(el.style.getPropertyValue(p))) hold(el, p);
    }
  });
}

// ---------------------------------------------------------------- capture
async function capture(dir) {
  const only = flags.only ? flags.only.split(",") : null;
  const themes = (flags.themes ?? "light,dark").split(",");
  const widths = (flags.widths ?? flags.width ?? "1440,1024,390").split(",").map(Number);
  const popups = !("no-popups" in flags);
  await mkdir(dir, { recursive: true });
  const shoot = (page, file) =>
    page.screenshot({
      path: path.join(dir, file),
      fullPage: !flags.height,
      animations: "disabled",
      caret: "hide",
    });
  await withServer(async (base) => {
    const browser = await launch();
    for (const theme of themes) {
      for (const [name, route, opts = {}] of ROUTES) {
        if (only && !only.includes(name)) continue;
        const routeWidths = opts.widths ? widths.filter((w) => opts.widths.includes(w)) : widths;
        for (const width of routeWidths) {
          const context = await newContext(browser, theme, opts, width);
          const page = await context.newPage();
          await page.goto(base + route, { waitUntil: "domcontentloaded" });
          await settle(page);
          if (opts.act) {
            // A layout that doesn't offer the control (the builder below
            // desktop width) keeps its plain shot, with a note.
            page.setDefaultTimeout(5000);
            await opts.act(page).catch(() => console.log(`  ${name}: nothing to open at ${width}`));
            await settle(page);
          }
          await growToFrame(page);
          await shoot(page, `${name}-${theme}-${width}.png`);
          console.log(`${name}-${theme}-${width}  ${new URL(page.url()).pathname}`);
          if (popups && !opts.act && width === Math.max(...widths)) {
            await capturePopups(page, (n) =>
              shoot(page, `${name}--popup-${n}-${theme}-${width}.png`),
            );
          }
          await context.close();
        }
      }
    }
    await browser.close();
  });
}

/** Opens each visible [aria-haspopup] trigger in turn, shoots it open, and
 * closes it with Escape. A trigger that leaves the page (or can't be clicked)
 * is skipped, and the page is reloaded so the next one starts clean. */
async function capturePopups(page, shoot) {
  const url = page.url();
  // The boards of /dev/ui draw each control once per state. Their triggers
  // are pictures of states; the working sheet under them has the live ones.
  const triggers = () => page.locator("[aria-haspopup]:visible:not(.dev-board *)");
  const count = await triggers().count();
  let n = 0;
  for (let i = 0; i < count; i++) {
    const trigger = triggers().nth(i);
    try {
      await trigger.click({ timeout: 2000 });
    } catch {
      continue;
    }
    await page.waitForTimeout(400);
    if (page.url() !== url) {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await settle(page);
      continue;
    }
    await shoot(++n);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
  }
  if (n) console.log(`  ${n} popups`);
}

// ---------------------------------------------------------------- compare
async function compare(beforeDir, afterDir, outDir = path.join(afterDir, "diff")) {
  const before = new Set((await readdir(beforeDir)).filter((f) => f.endsWith(".png")));
  const after = (await readdir(afterDir)).filter((f) => f.endsWith(".png"));
  await mkdir(outDir, { recursive: true });
  const browser = await launch();
  const page = await browser.newPage();
  // Serve both folders on one origin so the canvas can read the pixels.
  await page.route("http://shots.local/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<body>" });
    const [, side, file] = url.pathname.split("/");
    const dir = side === "a" ? beforeDir : afterDir;
    return route.fulfill({
      contentType: "image/png",
      body: await readFile(path.join(dir, decodeURIComponent(file))),
    });
  });
  await page.goto("http://shots.local/");
  const rows = [];
  for (const file of after) {
    if (!before.has(file)) {
      rows.push({ file, changed: "new screen" });
      continue;
    }
    const result = await page.evaluate(async (file) => {
      const load = (src) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });
      const [a, b] = await Promise.all([load(`/a/${file}`), load(`/b/${file}`)]);
      const w = Math.min(a.width, b.width);
      const h = Math.min(a.height, b.height);
      const read = (img) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, w, h);
      };
      const pa = read(a).data;
      const out = read(b);
      const pb = out.data;
      let changed = 0;
      for (let i = 0; i < pa.length; i += 4) {
        const d = Math.max(
          Math.abs(pa[i] - pb[i]),
          Math.abs(pa[i + 1] - pb[i + 1]),
          Math.abs(pa[i + 2] - pb[i + 2]),
        );
        if (d > 6) {
          changed++;
          pb[i] = 255;
          pb[i + 1] = 0;
          pb[i + 2] = 200;
        } else {
          pb[i] = pb[i] * 0.5;
          pb[i + 1] = pb[i + 1] * 0.5;
          pb[i + 2] = pb[i + 2] * 0.5;
        }
      }
      document.body.innerHTML = "";
      document.body.style.margin = "0";
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d").putImageData(out, 0, 0);
      document.body.appendChild(c);
      return {
        changed,
        total: w * h,
        sizeChanged: a.width !== b.width || a.height !== b.height,
        sizes: [`${a.width}x${a.height}`, `${b.width}x${b.height}`],
      };
    }, file);
    const pct = (100 * result.changed) / result.total;
    if (result.changed > 0) {
      await page.locator("canvas").screenshot({ path: path.join(outDir, file) });
    }
    rows.push({
      file,
      changed: `${pct.toFixed(2)}%`,
      size: result.sizeChanged ? `${result.sizes[0]} -> ${result.sizes[1]}` : "",
    });
  }
  await browser.close();
  for (const f of before) if (!after.includes(f)) rows.push({ file: f, changed: "missing" });
  rows.sort(
    (x, y) => parseFloat(y.changed) - parseFloat(x.changed) || x.file.localeCompare(y.file),
  );
  console.table(rows);
  await writeFile(path.join(outDir, "report.json"), JSON.stringify(rows, null, 2));
}

// ----------------------------------------------------------------- boards
/** Saves each component's Light and Dark panels on /dev/ui as
 * <component>-light.png and <component>-dark.png, to compare with the
 * same panels exported from the Figma file into
 * docs/design/elevenlabs/reference/. Each board pins its own themes, so
 * one pass covers both. */
async function boards(dir) {
  await mkdir(dir, { recursive: true });
  await withServer(async (base) => {
    const browser = await launch();
    const context = await newContext(browser, "light", {}, 1680);
    const page = await context.newPage();
    await page.goto(base + "/dev/ui", { waitUntil: "domcontentloaded" });
    await settle(page);
    for (const block of await page.locator(".dev-board__block[data-component]").all()) {
      const name = await block.getAttribute("data-component");
      for (const panel of ["light", "dark"]) {
        await block.locator(`[data-panel="${panel}"]`).screenshot({
          path: path.join(dir, `${name}-${panel}.png`),
          animations: "disabled",
          caret: "hide",
        });
      }
      console.log(name);
    }
    await browser.close();
  });
}

// ---------------------------------------------------------- compare-image
async function compareImage(a, b, out) {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "shots-"));
  const name = path.basename(out);
  await mkdir(path.join(tmp, "a"));
  await mkdir(path.join(tmp, "b"));
  await copyFile(a, path.join(tmp, "a", name));
  await copyFile(b, path.join(tmp, "b", name));
  await compare(path.join(tmp, "a"), path.join(tmp, "b"), path.join(tmp, "diff"));
  const heatmap = path.join(tmp, "diff", name);
  if (existsSync(heatmap)) {
    await mkdir(path.dirname(out), { recursive: true });
    await copyFile(heatmap, out);
    console.log(`heatmap -> ${out}`);
  }
}

// ---------------------------------------------------------------- props
async function stylesheetNames() {
  const dir = path.join(root, "src/styles");
  const names = new Set();
  for (const f of await readdir(dir)) {
    if (!f.endsWith(".css")) continue;
    const text = await readFile(path.join(dir, f), "utf8");
    for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) names.add(m[1]);
  }
  return names;
}

async function props(file) {
  const names = await stylesheetNames();
  if (flags.names && existsSync(flags.names)) {
    const earlier = JSON.parse(await readFile(flags.names, "utf8"));
    for (const n of Object.keys(earlier.light ?? {})) names.add(n);
  }
  const list = [...names].sort();
  const snapshot = {};
  await withServer(async (base) => {
    const browser = await launch();
    for (const theme of ["light", "dark"]) {
      const context = await newContext(browser, theme);
      const page = await context.newPage();
      await page.goto(base + "/templates", { waitUntil: "domcontentloaded" });
      await settle(page);
      snapshot[theme] = await page.evaluate((list) => {
        const cs = getComputedStyle(document.documentElement);
        return Object.fromEntries(list.map((n) => [n, cs.getPropertyValue(n).trim()]));
      }, list);
      await context.close();
    }
    await browser.close();
  });
  await writeFile(file, JSON.stringify(snapshot, null, 1));
  console.log(`${list.length} custom properties x 2 themes -> ${file}`);
}

const normalize = (v = "") =>
  v
    .replace(/\s+/g, " ")
    .replace(
      /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g,
      (_, r, g, b, a) => `rgb(${r} ${g} ${b}${a === undefined ? "" : ` / ${Number(a)}`})`,
    )
    .trim();

// Prints values that changed and names that lost their value. Names that only
// gained one (new tokens) are counted, and listed with --all. Exits 1 when
// anything changed or was lost.
async function propsCompare(fileA, fileB) {
  const a = JSON.parse(await readFile(fileA, "utf8"));
  const b = JSON.parse(await readFile(fileB, "utf8"));
  let total = 0;
  for (const theme of ["light", "dark"]) {
    const names = new Set([...Object.keys(a[theme] ?? {}), ...Object.keys(b[theme] ?? {})]);
    const changed = [];
    const added = [];
    for (const n of [...names].sort()) {
      const x = normalize(a[theme]?.[n]);
      const y = normalize(b[theme]?.[n]);
      if (x === y) continue;
      if (!x) added.push({ property: n, after: y });
      else changed.push({ property: n, before: x, after: y || "(unset)" });
    }
    total += changed.length;
    console.log(`\n${theme}: ${changed.length} changed or lost, ${added.length} new`);
    if (changed.length) console.table(changed);
    if (added.length && "all" in flags) console.table(added);
  }
  process.exitCode = total ? 1 : 0;
}

// ---------------------------------------------------------------- a11y
// For every route (after its act) in each theme at one width: axe-core's
// WCAG 2.2 A and AA rules, then a keyboard walk. The walk presses Tab up to
// --tabs times from the top and records each stop: its role and name,
// whether it is on screen, and whether focus draws something (an outline or
// a box-shadow on it, its ::before or ::after, or an outline on a near
// ancestor). It flags a stop that is hidden or off screen, one with no
// visible focus and one with no name, and ends when Tab leaves the document
// or comes back to a control it has already stopped on. Writes the findings
// to <report.json>, even when the run fails, and prints a summary. It exits 1
// on any serious or critical axe violation or a route that errors or times
// out; the accepted ones (docs/design/elevenlabs/PLAN.md, "What the contrast
// and keyboard pass left") still count, so read the report, not the exit code.
async function a11y(file) {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  const only = flags.only ? flags.only.split(",") : null;
  const themes = (flags.themes ?? "light,dark").split(",");
  const width = Number(flags.width ?? 1440);
  const tabs = Number(flags.tabs ?? 60);
  const report = [];
  let serious = 0;
  try {
    await withServer(async (base) => {
      const browser = await launch();
      for (const theme of themes) {
        for (const [name, route, opts = {}] of ROUTES) {
          if (only && !only.includes(name)) continue;
          if (opts.widths && !opts.widths.includes(width)) continue;
          const context = await newContext(browser, theme, opts, width);
          // A page that never settles costs one row, not the run.
          let timer;
          const limit = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("timed out after 120 s")), 120_000);
          });
          try {
            await Promise.race([limit, audit(context)]);
          } catch (err) {
            report.push({ name, theme, route, error: String(err.message ?? err) });
            console.log(`${name}-${theme}  error ${err.message ?? err}`);
            serious++;
          } finally {
            clearTimeout(timer);
            await context.close().catch(() => {});
          }
          continue;
          async function audit(context) {
            const page = await context.newPage();
            await page.goto(base + route, { waitUntil: "domcontentloaded" });
            await settle(page);
            if (opts.act) {
              page.setDefaultTimeout(5000);
              await opts.act(page).catch(() => {});
              await settle(page);
            }
            const axe = await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
              .analyze();
            const violations = axe.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              help: v.help,
              targets: v.nodes.slice(0, 8).map((n) => n.target.join(" ")),
              count: v.nodes.length,
            }));
            serious += violations.filter(
              (v) => v.impact === "serious" || v.impact === "critical",
            ).length;
            // The keyboard walk starts from the document, as a person would.
            await page.evaluate(() => {
              // Focusing the root resets where the next Tab starts from, which
              // blur alone leaves wherever an act last clicked.
              const root = document.documentElement;
              root.setAttribute("tabindex", "-1");
              root.focus({ preventScroll: true });
              root.removeAttribute("tabindex");
              window.scrollTo(0, 0);
            });
            const stops = [];
            const issues = [];
            for (let i = 0; i < tabs; i++) {
              await page.keyboard.press("Tab");
              const stop = await page.evaluate(() => {
                const el = document.activeElement;
                if (!el || el === document.body || el === document.documentElement)
                  return { body: true };
                // Identical controls in a grid share a path and a name, so a
                // stop is known by a stamp on the element itself.
                if (el.hasAttribute("data-a11y-seen")) return { again: true };
                el.setAttribute("data-a11y-seen", "");
                const r = el.getBoundingClientRect();
                const cs = getComputedStyle(el);
                const name =
                  el.getAttribute("aria-label") ||
                  (el.labels?.[0]?.textContent?.trim() ?? "") ||
                  (el.getAttribute("aria-labelledby") &&
                    document.getElementById(el.getAttribute("aria-labelledby"))?.textContent) ||
                  el.textContent?.trim().slice(0, 40) ||
                  el.getAttribute("title") ||
                  el.getAttribute("placeholder") ||
                  "";
                const path = [];
                for (let n = el; n && n !== document.body && path.length < 4; n = n.parentElement)
                  path.unshift(
                    n.tagName.toLowerCase() +
                      (n.className && typeof n.className === "string"
                        ? "." + n.className.trim().split(/\s+/).slice(0, 2).join(".")
                        : ""),
                  );
                const ring =
                  (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) ||
                  (cs.boxShadow && cs.boxShadow !== "none");
                // A focus ring drawn by a ::before or ::after halo counts too.
                const pseudo = ["::before", "::after"].some((p) => {
                  const ps = getComputedStyle(el, p);
                  return (
                    (ps.outlineStyle !== "none" && parseFloat(ps.outlineWidth) > 0) ||
                    (ps.boxShadow && ps.boxShadow !== "none")
                  );
                });
                // So does an outline on a near ancestor, drawn by :has() or
                // :focus-within around a bare input, or a box-shadow in the
                // focus/ring color on an ancestor holding the focus (the open
                // search field's box).
                const probe = document.createElement("span");
                probe.style.color = "var(--focus-ring)";
                document.body.append(probe);
                const focusColor = getComputedStyle(probe).color;
                probe.remove();
                // A card whose whole box takes the ring for its name's button
                // sits four levels up, so the walk goes five.
                let around = false;
                for (let n = el.parentElement, d = 0; n && d < 5; n = n.parentElement, d++) {
                  const as = getComputedStyle(n);
                  if (as.outlineStyle !== "none" && parseFloat(as.outlineWidth) > 0) around = true;
                  if (focusColor && n.matches(":focus-within") && as.borderTopColor === focusColor)
                    around = true;
                  if (focusColor && n.matches(":focus-within") && as.boxShadow.includes(focusColor))
                    around = true;
                }
                return {
                  key: path.join(" > ") + "|" + name,
                  role: el.getAttribute("role") || el.tagName.toLowerCase(),
                  name,
                  path: path.join(" > "),
                  visible: r.width > 0 && r.height > 0 && cs.visibility !== "hidden",
                  onScreen:
                    r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth,
                  focusVisible: el.matches(":focus-visible"),
                  ring: ring || pseudo || around,
                };
              });
              // Tab past the last control leaves the document, and the page
              // reports the body: the walk is done.
              if (stop.body) break;
              if (stop.again) break; // wrapped around
              stops.push(stop);
              if (!stop.visible) issues.push({ kind: "focus on a hidden element", ...stop });
              else if (!stop.onScreen) issues.push({ kind: "focus off screen", ...stop });
              if (stop.visible && !stop.ring) issues.push({ kind: "no visible focus", ...stop });
              if (!stop.name.trim()) issues.push({ kind: "no name", ...stop });
            }
            report.push({ name, theme, route, violations, stops: stops.length, issues });
            console.log(
              `${name}-${theme}  axe ${violations.map((v) => `${v.id}(${v.impact},${v.count})`).join(" ") || "clean"}  tab stops ${stops.length}  issues ${issues.length}`,
            );
          }
        }
      }
      await browser.close();
    });
  } finally {
    await writeFile(file, JSON.stringify(report, null, 2));
  }
  process.exitCode = serious ? 1 : 0;
}

// ---------------------------------------------------------------- fit
/** Text that no longer fits (premium polish P5) and text that is cut
 * (component library L1, D34). On every route, at each width and in each
 * theme, it lists, each keyed by its element's classes and its text so two
 * runs can be compared:
 *
 *   truncated             an ellipsis cuts the text short (expected for
 *                         names in cards, rows, menus and tabs)
 *   truncated-no-tooltip  the same, with no `title` and no Tooltip trigger
 *                         (data-tooltip, set by the Tooltip primitive) on the
 *                         element or around it, so the full text is lost
 *   clipped, clipped-tall the element's own overflow cuts its text
 *   spills                text runs out of its box
 *   cut                   a glyph is cut by an ancestor that clips. The text
 *                         is measured through a Range (getClientRects), so
 *                         the inline content area counts, ascenders and
 *                         descenders included, not the box trimmed to cap
 *                         height. An ancestor clips when its overflow-x or
 *                         overflow-y is hidden, clip, auto or scroll, it has
 *                         `contain: paint`, a `clip-path` or a line clamp, and
 *                         it sits on the text's containing-block chain. A
 *                         line box partly outside its padding box by more
 *                         than 0.5px is cut; one wholly outside is hidden
 *                         content (a collapsed panel, a scrolled-off row),
 *                         not a cut. A scroll area counts only when it
 *                         scrolls by 8px or less on that axis, a scroller the
 *                         glyphs themselves made; a real scroll area is
 *                         allowed to cut the row at its edge
 *   squeezed              a flex row squeezed the text to nothing
 *   lines:N               a .t-* text on more than one line
 *
 * Graphics are skipped (the artboard, previews, the editor's canvas
 * .sp-canvas-viewport, and any SchemaRenderer root, the only element drawn
 * as "relative w-full overflow-hidden" with an inline aspect-ratio): they
 * never read platform type. So are
 * visually hidden text (.sr-only, the .sp-live regions) and anything
 * aria-hidden.
 *
 *   node scripts/new-look/shots.mjs fit <report.json> [--only a,b] [--widths 1440,1024,390] [--themes light,dark] [--fail] [--base URL]
 *   node scripts/new-look/shots.mjs fit-compare <before.json> <after.json>
 *
 * --themes defaults to light (themes rarely change layout; run both before a
 * pull request, P7). --fail exits non-zero when any route has a cut,
 * clipped, clipped-tall or truncated-no-tooltip finding, or a route errors,
 * and prints each one.
 */
const FIT_FAILS = new Set(["cut", "clipped", "clipped-tall", "truncated-no-tooltip"]);

async function fit(file) {
  const only = flags.only ? flags.only.split(",") : null;
  const widths = (flags.widths ?? "1440,1024,390").split(",").map(Number);
  const themes = (flags.themes ?? "light").split(",");
  const report = [];
  try {
    await withServer(async (base) => {
      const browser = await launch();
      for (const [name, route, opts = {}] of ROUTES) {
        if (only && !only.includes(name)) continue;
        const routeWidths = opts.widths ? widths.filter((w) => opts.widths.includes(w)) : widths;
        for (const theme of themes)
          for (const width of routeWidths) {
            const context = await newContext(browser, theme, opts, width);
            let timer;
            try {
              const limit = new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error("timed out after 120 s")), 120_000);
              });
              const findings = await Promise.race([limit, scanFit(context, base + route, opts)]);
              report.push({ name, theme, width, route, findings });
              const failing = findings.filter((f) => FIT_FAILS.has(f.kind)).length;
              console.log(
                `${name}-${theme}-${width}  ${findings.length} finding${findings.length === 1 ? "" : "s"}${failing ? `, ${failing} failing` : ""}`,
              );
            } catch (e) {
              report.push({ name, theme, width, route, error: String(e.message ?? e) });
              console.log(`${name}-${theme}-${width}  error ${e.message ?? e}`);
            } finally {
              clearTimeout(timer);
              await context.close();
            }
          }
      }
      await browser.close();
    });
  } finally {
    await writeFile(file, JSON.stringify(report, null, 2));
  }
  if (flags.fail) {
    let failing = 0;
    for (const row of report) {
      const id = `${row.name}-${row.theme}-${row.width}`;
      if (row.error) {
        failing += 1;
        console.error(`FAIL ${id}  error ${row.error}`);
        continue;
      }
      for (const f of row.findings.filter((f) => FIT_FAILS.has(f.kind))) {
        failing += 1;
        console.error(`FAIL ${id}  ${f.kind}  ${f.key}${f.by ? `  by ${f.by} (${f.px}px)` : ""}`);
      }
    }
    console.log(`${failing} failing finding${failing === 1 ? "" : "s"}`);
    if (failing) process.exitCode = 1;
  }
}

async function scanFit(context, url, opts) {
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await settle(page);
  // A state that never opened would read as clean, so a failed act is a
  // finding of its own.
  let actFailed = null;
  if (opts.act) {
    page.setDefaultTimeout(5000);
    await opts.act(page).catch((e) => {
      actFailed = { kind: "act-failed", key: String(e?.message ?? e).split("\n")[0] };
    });
    await settle(page);
  }
  const findings = await page.evaluate(() => {
    const SKIP =
      "[data-dev-banner], svg, canvas, .sp-artboard, .sp-tcard__frame, .sp-tbcard__preview, .ui-preview, [aria-hidden='true'], .sr-only, .sp-live, .sp-canvas-viewport, .relative.w-full.overflow-hidden[style*='aspect-ratio']";
    const keyOf = (el) => {
      const cls = [...el.classList]
        .filter((c) => !c.startsWith("t-"))
        .slice(0, 3)
        .join(".");
      const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 48);
      return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}|${text}`;
    };
    const linesOf = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const tops = new Set();
      for (const r of range.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top));
      return tops.size;
    };
    // The cut check. An ancestor clips the text when it is on the text's
    // containing-block chain and clips on that axis.
    const clipsAxis = (v) => v === "hidden" || v === "clip" || v === "auto" || v === "scroll";
    const scrolls = (v) => v === "auto" || v === "scroll";
    const establishes = (cs, pos) => {
      const contains =
        cs.transform !== "none" ||
        cs.filter !== "none" ||
        /paint|layout|strict|content/.test(cs.contain);
      return pos === "fixed" ? contains : contains || cs.position !== "static";
    };
    const rectsOf = (el) => {
      const rects = [];
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
      }
      return rects;
    };
    const cutOf = (el, cs) => {
      let rects = rectsOf(el);
      if (!rects.length) return null;
      // An element that truncates itself with an ellipsis hides the text
      // past its own edge; ancestors judge only what it shows.
      if (cs.textOverflow === "ellipsis" && /hidden|clip/.test(cs.overflowX)) {
        const own = el.getBoundingClientRect();
        rects = rects
          .map((r) => ({
            left: Math.max(r.left, own.left),
            right: Math.min(r.right, own.right),
            top: r.top,
            bottom: r.bottom,
          }))
          .filter((r) => r.right > r.left);
        if (!rects.length) return null;
      }
      let pos = cs.position;
      // Past a real scroller on an axis, its content is scrolled, not cut:
      // ancestors above it no longer judge that axis. (A scroller cut by an
      // outer clip goes unreported on that axis; its own box is not text.)
      let scrolledX = false;
      let scrolledY = false;
      for (
        let a = el;
        a && a !== document.documentElement;
        a = a === el ? a.parentElement : a.parentElement
      ) {
        const acs = a === el ? cs : getComputedStyle(a);
        if (a !== el) {
          if ((pos === "absolute" || pos === "fixed") && !establishes(acs, pos)) continue;
          pos = acs.position;
        }
        if (a === document.body) break;
        const paint = /paint|strict|content/.test(acs.contain);
        const clamp = acs.webkitLineClamp && acs.webkitLineClamp !== "none";
        let x = paint || clipsAxis(acs.overflowX);
        let y = paint || clamp || clipsAxis(acs.overflowY);
        // A real scroll area may cut the row at its edge; a scroller the
        // glyphs made by poking out of the box may not.
        if (!paint && scrolls(acs.overflowX) && a.scrollWidth - a.clientWidth > 8) {
          x = false;
          scrolledX = true;
        } else if (scrolledX) x = false;
        if (!paint && !clamp && scrolls(acs.overflowY) && a.scrollHeight - a.clientHeight > 8) {
          y = false;
          scrolledY = true;
        } else if (scrolledY) y = false;
        // The element's own ellipsis is truncation, reported on its own.
        if (a === el && cs.textOverflow === "ellipsis") x = false;
        const clipPath = acs.clipPath && acs.clipPath !== "none";
        if (!x && !y && !clipPath) continue;
        const b = a.getBoundingClientRect();
        const box =
          clipPath && !x && !y
            ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom }
            : {
                left: b.left + a.clientLeft,
                top: b.top + a.clientTop,
                right: b.left + a.clientLeft + a.clientWidth,
                bottom: b.top + a.clientTop + a.clientHeight,
              };
        const cx = x || clipPath;
        const cy = y || clipPath;
        let worst = 0;
        for (const r of rects) {
          // Wholly outside on a clipping axis: hidden content, not a cut.
          if (cx && (r.right <= box.left || r.left >= box.right)) continue;
          if (cy && (r.bottom <= box.top || r.top >= box.bottom)) continue;
          if (cx) worst = Math.max(worst, box.left - r.left, r.right - box.right);
          if (cy) worst = Math.max(worst, box.top - r.top, r.bottom - box.bottom);
        }
        if (worst > 0.5)
          return {
            by: a === el ? "itself" : keyOf(a).split("|")[0],
            px: Math.round(worst * 10) / 10,
          };
      }
      return null;
    };
    const hasTooltip = (el) => Boolean(el.closest("[title]:not([title='']), [data-tooltip]"));

    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(SKIP)) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden") continue;
      const key = keyOf(el);
      // Text a flex row squeezed to nothing: there, but unreadable.
      if (rect.width === 0) {
        out.push({ kind: "squeezed", key });
        continue;
      }
      const wide = el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0;
      const tall = el.scrollHeight > el.clientHeight + 3 && el.clientHeight > 0;
      const clips = (v) => v === "hidden" || v === "clip";
      if (cs.textOverflow === "ellipsis" && wide)
        out.push({ kind: hasTooltip(el) ? "truncated" : "truncated-no-tooltip", key });
      else if (wide && clips(cs.overflowX)) out.push({ kind: "clipped", key });
      else if (wide && cs.display !== "inline") out.push({ kind: "spills", key });
      if (tall && clips(cs.overflowY) && cs.textOverflow !== "ellipsis")
        out.push({ kind: "clipped-tall", key });
      const cut = cutOf(el, cs);
      if (cut) out.push({ kind: "cut", key, ...cut });
      if ([...el.classList].some((c) => c.startsWith("t-"))) {
        const lines = linesOf(el);
        if (lines > 1) out.push({ kind: `lines:${lines}`, key });
      }
    }
    return out;
  });
  return actFailed ? [actFailed, ...findings] : findings;
}

async function fitCompare(beforeFile, afterFile) {
  const read = async (f) => JSON.parse(await readFile(f, "utf8"));
  const [before, after] = await Promise.all([read(beforeFile), read(afterFile)]);
  const idOfRow = (r) => `${r.name}@${r.theme ?? "light"}@${r.width}`;
  const index = (rows) => new Map(rows.map((r) => [idOfRow(r), r]));
  const b = index(before);
  let added = 0;
  let removed = 0;
  for (const row of after) {
    const id = idOfRow(row);
    const prev = b.get(id);
    if (row.error || prev?.error) {
      console.log(
        `${id}  ${row.error ? `after: ${row.error}` : ""}${prev?.error ? ` before: ${prev.error}` : ""}`,
      );
      continue;
    }
    const idOf = (f) => `${f.kind}|${f.key}`;
    const had = new Set((prev?.findings ?? []).map(idOf));
    const has = new Set(row.findings.map(idOf));
    const now = row.findings.filter((f) => !had.has(idOf(f)));
    const gone = (prev?.findings ?? []).filter((f) => !has.has(idOf(f)));
    for (const f of now) console.log(`${id}  NEW ${f.kind}  ${f.key}`);
    for (const f of gone) console.log(`${id}  GONE ${f.kind}  ${f.key}`);
    added += now.length;
    removed += gone.length;
  }
  console.log(`${added} new finding${added === 1 ? "" : "s"}, ${removed} gone`);
}

// ---------------------------------------------------------------- main
if (mode === "capture" && positional[0]) await capture(positional[0]);
else if (mode === "compare" && positional[1]) await compare(...positional);
else if (mode === "compare-image" && positional[2]) await compareImage(...positional);
else if (mode === "boards" && positional[0]) await boards(positional[0]);
else if (mode === "props" && positional[0]) await props(positional[0]);
else if (mode === "props-compare" && positional[1]) await propsCompare(...positional);
else if (mode === "a11y" && positional[0]) await a11y(positional[0]);
else if (mode === "fit" && positional[0]) await fit(positional[0]);
else if (mode === "fit-compare" && positional[1]) await fitCompare(...positional);
else usage();
