#!/usr/bin/env node
/* Builds the component reference from docs/design-system/components.json.
 *
 *   npm run ds:docs           writes docs/design-system/components/{atoms,molecules,organisms,patterns}.md
 *   npm run ds:docs:check     fails when those files are out of date with the JSON
 *   node scripts/design-system/build-docs.mjs --figma
 *                             prints Plugin API code that writes the same specs into
 *                             each main component's description in the Figma file,
 *                             for a Claude session to run through use_figma
 *
 * components.json is the one place a component spec is edited. The markdown
 * and the Figma descriptions are generated from it, so the docs, the file and
 * the code mapping cannot drift apart (docs/design-system/design-code.md).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(root, "docs/design-system/components.json");
const OUT = path.join(root, "docs/design-system/components");
const check = process.argv.includes("--check");
const figma = process.argv.includes("--figma");

const { components } = JSON.parse(await readFile(SRC, "utf8"));

const LAYERS = [
  [
    "atom",
    "atoms",
    "Atoms",
    "The smallest parts: controls and display elements bound straight to tokens.",
  ],
  ["molecule", "molecules", "Molecules", "Rows, fields and items built only from atoms."],
  [
    "organism",
    "organisms",
    "Organisms",
    "Shared structures built from molecules: the shell, menus, dialogs, cards and the editor rails.",
  ],
  [
    "pattern",
    "patterns",
    "Patterns",
    "Organisms composed for one product area, with the route each one serves.",
  ],
];
const STATUS_ORDER = ["Spec", "Roadmap", "Exploration", "Deprecated"];
const anchor = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const codeCell = (c) => (c.code.component === "—" ? "None yet" : `\`${c.code.component}\``);

function entry(c, file) {
  // An explicit anchor, because GitHub drops the slash in "Logo/Mark" instead of
  // turning it into a dash, so the heading's own anchor would not match the index.
  const lines = [`<a id="${anchor(c.name)}"></a>`, "", `### ${c.name}`, ""];
  const meta = [
    `**${c.status}**`,
    c.figma.node ? `Figma \`${c.figma.node}\`` : (c.figma.note ?? "Figma: Atoms page, Logo frame"),
    c.code.component === "—"
      ? "Code: none yet"
      : `Code \`${c.code.component}\`${c.code.file ? ` in \`${c.code.file}\`` : ""}`,
  ];
  if (c.route) meta.push(`Route \`${c.route}\``);
  lines.push(meta.join(" · "), "", c.purpose, "");
  if (c.use.length) lines.push("**Use**", "", ...c.use.map((u) => `- ${u}`), "");
  if (c.avoid.length) lines.push("**Avoid**", "", ...c.avoid.map((u) => `- ${u}`), "");
  lines.push(`**Properties.** ${c.api}`, "");
  if (c.states) lines.push(`**States and look.** ${c.states}`, "");
  lines.push(`**Accessibility.** ${c.accessibility}`, "");
  if (c.tokens) lines.push(`**Tokens.** ${c.tokens}`, "");
  if (c.composedOf.length)
    lines.push(
      `**Built from.** ${c.composedOf
        .map((d) => {
          const target = components.find((x) => x.name === d);
          if (!target) throw new Error(`${c.name} is built from unknown component "${d}"`);
          const targetFile = LAYERS.find((l) => l[0] === target.layer)[1];
          return targetFile === file
            ? `[${d}](#${anchor(d)})`
            : `[${d}](${targetFile}.md#${anchor(d)})`;
        })
        .join(", ")}`,
      "",
    );
  if (c.code.notes) lines.push(`**Code notes.** ${c.code.notes}`, "");
  return lines.join("\n");
}

function page([layer, file, title, intro]) {
  const list = components
    .filter((c) => c.layer === layer)
    .sort(
      (a, b) =>
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
        a.group.localeCompare(b.group) ||
        0,
    );
  const groups = [...new Set(list.map((c) => c.group))];
  const out = [
    `<!-- GENERATED FILE. Edit docs/design-system/components.json, then run npm run ds:docs. -->`,
    "",
    `# ${title}`,
    "",
    `${intro} ${list.length} components. Read \`../components.md\` first for the rules every component follows; each entry below adds only what is specific to it.`,
    "",
    "| Component | Group | Status | Code |",
    "|---|---|---|---|",
    ...list.map(
      (c) => `| [${c.name}](#${anchor(c.name)}) | ${c.group} | ${c.status} | ${codeCell(c)} |`,
    ),
    "",
  ];
  for (const g of groups) {
    out.push(`## ${g}`, "");
    for (const c of list.filter((x) => x.group === g)) out.push(entry(c, file));
  }
  return (
    out
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd() + "\n"
  );
}

function figmaDescription(c) {
  const file = LAYERS.find((l) => l[0] === c.layer)[1];
  const parts = [c.purpose];
  if (c.status !== "Spec") parts.unshift(`${c.status}.`);
  if (c.use.length) parts.push(`Use: ${c.use.join(" ")}`);
  if (c.avoid.length) parts.push(`Avoid: ${c.avoid.join(" ")}`);
  if (c.states) parts.push(c.states);
  if (c.code.component !== "—")
    parts.push(
      `React: ${c.code.component}${c.code.file ? ` (${c.code.file})` : ""}.${c.code.notes ? " " + c.code.notes : ""}`,
    );
  parts.push(`Spec: docs/design-system/components/${file}.md#${anchor(c.name)}`);
  return parts.join("\n");
}

if (figma) {
  const map = Object.fromEntries(
    components.filter((c) => c.figma.node).map((c) => [c.figma.node, figmaDescription(c)]),
  );
  process.stdout.write(
    `const D = ${JSON.stringify(map)};\n` +
      "let n = 0; const missing = [];\n" +
      "for (const [id, text] of Object.entries(D)) { const node = await figma.getNodeByIdAsync(id); " +
      "if (!node || (node.type !== 'COMPONENT' && node.type !== 'COMPONENT_SET')) { missing.push(id); continue; } " +
      "node.description = text; n++; }\n" +
      "return { updated: n, missing };\n",
  );
  process.exit(0);
}

const files = LAYERS.map((l) => [path.join(OUT, `${l[1]}.md`), page(l)]);
if (check) {
  const stale = [];
  for (const [file, text] of files) {
    let current = "";
    try {
      current = await readFile(file, "utf8");
    } catch {
      /* a missing file counts as stale */
    }
    if (current !== text) stale.push(path.relative(root, file));
  }
  if (stale.length) {
    console.error(`Out of date: ${stale.join(", ")}. Run \`npm run ds:docs\`.`);
    process.exit(1);
  }
  console.log("The component reference is up to date.");
} else {
  await mkdir(OUT, { recursive: true });
  for (const [file, text] of files) await writeFile(file, text);
  console.log(
    `Wrote ${files.length} files in docs/design-system/components/ from ${components.length} components.`,
  );
}
