// SocialPaint library text audit.
//
// Plain Figma Plugin API code for the Figma file "SocialPaint · Component
// Library (Copy)" (8K6iN4Sdy9B7CeXeyPFm73). It changes nothing: the clones it
// makes to measure text are removed before it returns. A Claude session with
// the Figma connector pastes this file into `use_figma` and adds
// `return await auditText();` at the end. It reports, per page:
//
//   clipped   text whose glyphs (descenders and accents included, since every
//             text style is trimmed to cap height) are cut by a frame that
//             clips its content
//   truncates text set to truncate or to a maximum number of lines. Figma
//             cuts trimmed text at its own box when it truncates, so library
//             text never truncates; code truncates with a Tooltip instead
//   overflow  text whose glyphs run past the sides of its own parent
//   stale     auto-width text whose box is narrower than what it renders
//             (fix: set its characters again)
//   tracking  Inter text whose letter spacing is off the size scale in
//             docs/design-system/foundations.md section 2 (Titles included,
//             J57), outside copies scaled down as specimens
//
// Why the clones: absoluteRenderBounds is already cut by every clipping
// ancestor, so comparing it with those ancestors finds nothing. The audit
// clones each distinct text to the page, outside any frame, reads its
// unclipped glyph bounds there, and lays those over the original.
//
// Every count should be 0. On 2026-12-11 the first run of this method found
// 270 placements of text cut by 141 layout frames that clipped by default,
// and 15 truncating text layers; all were fixed and the next run found 0
// across 2,031 text layers. On 2026-12-13 a run outside Explorations found
// 6 clipping frames, 12 truncating layers in the Draft and Asset cards,
// Template card names and Variation labels running past their columns, and
// 28 scaled specimen copies the tracking check now skips; all were fixed and
// the next run found 0 across 14,301 text layers. Explorations is not
// audited. On 2026-12-14, after Label/XS caps (J61), a run found 0 across
// 14,405 text layers. docs/design-system/design-code.md section 5 says when
// to run it.

const TRACKING = {
  8: -2,
  11: -2,
  12: -2.1,
  13: -2.2,
  14: -2.3,
  16: -2.5,
  18: -2.7,
  20: -2.9,
  28: -3.3,
  32: -3.5,
};

// findAllWithCriteria can skip layers inside instances that have not been
// materialized yet, so the audit walks children by hand, which loads them.
function textsOf(root) {
  const out = [];
  const stack = [...root.children];
  while (stack.length) {
    const n = stack.pop();
    if (n.type === "TEXT") out.push(n);
    else if ("children" in n) for (const c of n.children) stack.push(c);
  }
  return out;
}

async function auditText() {
  const pages = [];
  const examples = [];
  const note = (s) => {
    if (examples.length < 40) examples.push(s);
  };
  const offsets = new Map();
  for (const page of figma.root.children) {
    // Explorations and the Training archive are not part of the system.
    if (page.name === "Explorations" || page.name.startsWith("Training")) continue;
    await page.loadAsync();
    const counts = {
      page: page.name,
      text: 0,
      clipped: 0,
      truncates: 0,
      overflow: 0,
      stale: 0,
      tracking: 0,
    };
    for (const t of textsOf(page)) {
      if (!t.visible) continue;
      const rb = t.absoluteRenderBounds;
      if (!rb) continue;
      counts.text++;
      const label = `${page.name}: "${t.characters.slice(0, 24)}" ${t.id}`;

      // Unclipped glyph bounds, measured once per distinct text.
      const key = [
        t.characters,
        t.width.toFixed(1),
        t.textAutoResize,
        JSON.stringify(t.fontName),
        String(t.fontSize),
        JSON.stringify(t.letterSpacing),
        JSON.stringify(t.lineHeight),
        t.leadingTrim,
        t.textAlignHorizontal,
      ].join("|");
      let off = offsets.get(key);
      if (off === undefined) {
        const c = t.clone();
        page.appendChild(c);
        c.x = -20000;
        c.y = -20000;
        const cb = c.absoluteBoundingBox;
        const cr = c.absoluteRenderBounds;
        off = cr
          ? {
              l: cr.x - cb.x,
              t: cr.y - cb.y,
              r: cr.x + cr.width - cb.x - cb.width,
              b: cr.y + cr.height - cb.y - cb.height,
            }
          : null;
        c.remove();
        offsets.set(key, off);
      }
      const box = t.absoluteBoundingBox;
      const glyphs = off
        ? {
            l: box.x + off.l,
            t: box.y + off.t,
            r: box.x + box.width + off.r,
            b: box.y + box.height + off.b,
          }
        : { l: rb.x, t: rb.y, r: rb.x + rb.width, b: rb.y + rb.height };

      for (let a = t.parent; a && a.type !== "PAGE"; a = a.parent) {
        if (!("clipsContent" in a) || !a.clipsContent || !a.absoluteBoundingBox) continue;
        const b = a.absoluteBoundingBox;
        const over = Math.max(
          b.x - glyphs.l,
          b.y - glyphs.t,
          glyphs.r - b.x - b.width,
          glyphs.b - b.y - b.height,
        );
        if (over > 0.5) {
          counts.clipped++;
          note(`clipped ${label} by ${a.name} ${a.id}`);
        }
      }
      if (
        t.textTruncation === "ENDING" ||
        t.textAutoResize === "TRUNCATE" ||
        (t.maxLines !== null && t.maxLines !== undefined)
      ) {
        counts.truncates++;
        note(`truncates ${label}`);
      }
      const par = t.parent;
      if (par && par.type !== "PAGE" && par.type !== "SECTION" && par.absoluteBoundingBox) {
        const b = par.absoluteBoundingBox;
        if (Math.max(b.x - glyphs.l, glyphs.r - b.x - b.width) > 1) {
          counts.overflow++;
          note(`overflow ${label} in ${par.name}`);
        }
      }
      if (t.textAutoResize === "WIDTH_AND_HEIGHT" && rb.width > t.width + 1.5) {
        counts.stale++;
        note(`stale ${label}`);
      }
      const font = t.fontName;
      const size = t.fontSize;
      const ls = t.letterSpacing;
      // A copy scaled down as a specimen shrinks the size but keeps the
      // percent tracking of the style it was drawn in, so it is skipped.
      let scaled = false;
      for (let a = t.parent; a && a.type !== "PAGE"; a = a.parent) {
        if (a.type === "INSTANCE" && Math.abs((a.scaleFactor ?? 1) - 1) > 0.001) scaled = true;
      }
      if (
        !scaled &&
        font !== figma.mixed &&
        font.family === "Inter" &&
        size !== figma.mixed &&
        ls !== figma.mixed
      ) {
        // Capitals (Label/XS caps) track at 0% (J61).
        const want = t.textCase === "UPPER" ? 0 : TRACKING[size];
        const got = ls.unit === "PERCENT" ? ls.value : (ls.value / size) * 100;
        if (want !== undefined && Math.abs(got - want) > 0.05) {
          counts.tracking++;
          note(`tracking ${label} is ${got.toFixed(2)}%, scale says ${want}%`);
        }
      }
    }
    pages.push(counts);
  }
  return { pages, examples };
}
