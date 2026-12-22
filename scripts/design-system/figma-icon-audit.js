// SocialPaint library icon color audit.
//
// Plain Figma Plugin API code for the Figma file "SocialPaint · Component
// Library (Copy)" (8K6iN4Sdy9B7CeXeyPFm73). A Claude session with the Figma
// connector pastes this file into `use_figma` and adds
// `return await auditIconColors();` at the end, or
// `return await auditIconColors({ fix: true });` to repair what it finds.
//
// Why it exists: a control colors its icon by overriding the strokes of the
// icon's vectors. When an icon is swapped for one with more vectors (a trash
// can has five, a plus has two), Figma carries the override only to the
// vectors that line up, and the rest keep `icon/default`. On a Danger button
// that left most of the trash can dark on red (CJ, 2026-12-13).
//
// It reports every visible `Icon` instance whose stroked vectors carry more
// than one color token. With `fix`, every vector takes the token the control
// set (the one that is not `icon/default`). Fix main components first, so
// instances follow them. Every count should be 0.

async function auditIconColors({ fix = false } = {}) {
  const vars = {};
  for (const v of await figma.variables.getLocalVariablesAsync()) vars[v.id] = v;
  const found = [];
  for (const page of figma.root.children) {
    await page.loadAsync();
    const icons = page.findAll((n) => n.type === "INSTANCE" && n.name === "Icon" && n.visible);
    for (const icon of icons) {
      const vectors = icon.findAll(
        (v) => v.type === "VECTOR" && v.visible && v.strokes && v.strokes.length,
      );
      if (vectors.length < 2) continue;
      const ids = vectors.map((v) => v.strokes[0].boundVariables?.color?.id ?? null);
      const names = new Set(ids.map((id) => (id ? vars[id].name : "raw")));
      if (names.size < 2) continue;
      found.push(`${page.name}: ${icon.id} ${[...names].join(" | ")}`);
      if (!fix) continue;
      const want = ids.find((id) => id && vars[id].name !== "icon/default");
      if (!want) continue;
      for (const v of vectors) {
        const stroke = JSON.parse(JSON.stringify(v.strokes[0]));
        v.strokes = [figma.variables.setBoundVariableForPaint(stroke, "color", vars[want])];
      }
    }
  }
  return { mixed: found.length, examples: found.slice(0, 40) };
}
