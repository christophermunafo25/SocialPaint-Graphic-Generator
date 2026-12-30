// Draws the lockup for emails, which can't show an SVG:
//   node scripts/brand/email-logo.mjs
// Three times its 132 by 24 size, on the white of the email's card, in the
// Light values of logo/mark and logo/ink.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const art = read("src/app/components/brandArt.ts");
const tokens = read("design/tokens/library/tokens.css");
// The first match is Light's; a token may point at another.
const token = (name) => {
  const value = tokens.match(new RegExp(`${name}: ([^;]+);`))[1];
  const alias = value.match(/^var\((.+)\)$/);
  return alias ? token(alias[1]) : value;
};
const [mark, ...word] = [...art.matchAll(/"(M[^"]+)"/g)].map((m) => m[1]);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="24" viewBox="0 0 132 24" style="display:block">
<path fill="${token("--logo-mark")}" d="${mark}"/>
${word.map((d) => `<path fill="${token("--logo-ink")}" d="${d}"/>`).join("\n")}</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 132, height: 24 },
  deviceScaleFactor: 3,
});
await page.setContent(`<body style="margin:0;background:#fff">${svg}`);
await page.screenshot({ path: "public/email/logo.png" });
await browser.close();
