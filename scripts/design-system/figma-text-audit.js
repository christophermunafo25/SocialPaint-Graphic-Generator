// SocialPaint library text audit.
//
// Plain Figma Plugin API code, read-only, for the Figma file
// "SocialPaint · Component Library (Copy)" (8K6iN4Sdy9B7CeXeyPFm73). A Claude
// session with the Figma connector pastes this file into `use_figma` and adds
// `return await auditText();` at the end. It reports, per page:
//
//   clipped   text whose rendered glyphs (descenders and accents included, since
//             every text style is trimmed to cap height) are cut by a frame
//             that clips its content
//   overflow  text that renders past the sides of its own parent
//   stale     auto-width text whose box is narrower than what it renders, so
//             the parent hugs the wrong width (fix: set its characters again)
//   tracking  text whose letter spacing is off the size scale in
//             docs/design-system/foundations.md section 2
//
// Template content inside preview wells keeps the tenant's type, so text that
// is not Inter is skipped by the tracking check. Every count should be 0; the
// result lists up to 40 examples with their node ids. On 2026-12-11 every count
// was 0 across 2,037 rendered text layers.
// docs/design-system/design-code.md section 5 says when to run it.

const TRACKING = {
  8: -1.5,
  11: -1.5,
  12: -1.6,
  13: -1.7,
  14: -1.8,
  16: -2,
  18: -2.2,
  20: -2.4,
  32: -3,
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
  for (const page of figma.root.children) {
    await page.loadAsync();
    const counts = { page: page.name, text: 0, clipped: 0, overflow: 0, stale: 0, tracking: 0 };
    for (const t of textsOf(page)) {
      if (!t.visible) continue;
      const rb = t.absoluteRenderBounds;
      if (!rb) continue;
      counts.text++;
      const label = `${page.name}: "${t.characters.slice(0, 24)}" ${t.id}`;
      for (let a = t.parent; a && a.type !== "PAGE"; a = a.parent) {
        if (!("clipsContent" in a) || !a.clipsContent || !a.absoluteBoundingBox) continue;
        const b = a.absoluteBoundingBox;
        const over = Math.max(
          b.x - rb.x,
          b.y - rb.y,
          rb.x + rb.width - b.x - b.width,
          rb.y + rb.height - b.y - b.height,
        );
        if (over > 0.5) {
          counts.clipped++;
          note(`clipped ${label} by ${a.name} ${a.id}`);
        }
      }
      const par = t.parent;
      if (par && par.type !== "PAGE" && par.type !== "SECTION" && par.absoluteBoundingBox) {
        const b = par.absoluteBoundingBox;
        if (Math.max(b.x - rb.x, rb.x + rb.width - b.x - b.width) > 1) {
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
      if (
        font !== figma.mixed &&
        font.family === "Inter" &&
        size !== figma.mixed &&
        ls !== figma.mixed
      ) {
        const want = TRACKING[size];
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
