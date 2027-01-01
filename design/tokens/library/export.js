// SocialPaint library token export.
//
// Plain Figma Plugin API code that reads the variables and styles of the Figma
// file "SocialPaint · Component Library (Copy)" (8K6iN4Sdy9B7CeXeyPFm73) and
// returns them in the shape of design/tokens/library/library.tokens.json.
//
// How to run it: a Claude session with the Figma connector pastes this file
// into `use_figma` with one line at the end, `return await exportSection("color")`,
// once per section ("primitives", "color", "scale", "context", "textStyles",
// "effectStyles"), because the tool truncates long results. Merge the sections
// into library.tokens.json (keep "$description" and "source", update
// source.exported), run `npx prettier --write` on it, then `npm run ds:tokens`.
// docs/design-system/tokens.md section 5 has the full procedure.

const SECTIONS = ["primitives", "color", "scale", "context", "textStyles", "effectStyles"];

async function exportSection(section) {
  if (!SECTIONS.includes(section)) throw new Error(`Unknown section "${section}"`);
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const variables = await figma.variables.getLocalVariablesAsync();
  const byId = new Map(variables.map((v) => [v.id, v]));
  const collection = (name) => {
    const found = collections.filter((c) => c.name === name);
    if (found.length !== 1)
      throw new Error(`Expected one collection "${name}", found ${found.length}`);
    return found[0];
  };
  const P = collection("Primitives");
  const C = collection("Color");
  const S = collection("Scale");
  const X = collection("Context");

  const byte = (n) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, "0");
  const hex = (c) => {
    const a = c.a === undefined ? 1 : c.a;
    return ("#" + byte(c.r) + byte(c.g) + byte(c.b) + (a < 1 ? byte(a) : "")).toUpperCase();
  };
  const plain = (s) =>
    s
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  const cssName = (v) => {
    const web = v.codeSyntax && v.codeSyntax.WEB;
    if (!web) throw new Error(`Variable "${v.name}" has no WEB code syntax`);
    return web.replace(/^var\((.*)\)$/, "$1");
  };
  const withDescription = (entry, d) => (d ? { ...entry, description: plain(d) } : entry);
  const inOrder = (c) => c.variableIds.map((id) => byId.get(id)).filter(Boolean);
  const only = (v) => v.valuesByMode[Object.keys(v.valuesByMode)[0]];

  if (section === "primitives") {
    const out = {};
    for (const v of inOrder(P))
      out[v.name] = withDescription({ css: cssName(v), value: hex(only(v)) }, v.description);
    return out;
  }

  if (section === "color") {
    const modeId = (name) => {
      const m = C.modes.find((x) => x.name === name);
      if (!m) throw new Error(`The Color collection has no "${name}" mode`);
      return m.modeId;
    };
    // A Color value is an alias to a primitive or to another Color token.
    // Follow the chain within the same mode to the primitive at its end.
    const follow = (v, mode) => {
      const first = v.valuesByMode[modeId(mode)];
      if (!first || first.type !== "VARIABLE_ALIAS")
        throw new Error(`Color "${v.name}" is a raw value in ${mode}; alias it to a primitive`);
      let target = byId.get(first.id);
      const ref = target.name;
      for (let i = 0; target.variableCollectionId === C.id; i++) {
        if (i > 6) throw new Error(`Color "${v.name}" aliases too deep in ${mode}`);
        const next = target.valuesByMode[modeId(mode)];
        if (!next || next.type !== "VARIABLE_ALIAS")
          throw new Error(`Color "${target.name}" is a raw value in ${mode}`);
        target = byId.get(next.id);
      }
      if (target.variableCollectionId !== P.id)
        throw new Error(`Color "${v.name}" ends outside Primitives in ${mode}`);
      return { ref, primitive: target.name, value: hex(only(target)) };
    };
    const out = {};
    for (const v of inOrder(C)) {
      const l = follow(v, "Light");
      const d = follow(v, "Dark");
      out[v.name] = withDescription(
        {
          css: cssName(v),
          light: l.ref,
          dark: d.ref,
          resolved: { light: l.value, dark: d.value },
          primitive: { light: l.primitive, dark: d.primitive },
          scopes: v.scopes,
        },
        v.description,
      );
    }
    return out;
  }

  if (section === "scale") {
    const out = {};
    for (const v of inOrder(S)) {
      if (v.resolvedType !== "FLOAT" && v.resolvedType !== "STRING")
        throw new Error(`Scale "${v.name}" is ${v.resolvedType}`);
      // A Scale token may alias another (radius/chip is radius/sm): export the
      // number it resolves to and name the token it aliases.
      let value = only(v);
      let alias;
      if (value && value.type === "VARIABLE_ALIAS") {
        const target = byId.get(value.id);
        if (!target || target.variableCollectionId !== S.id)
          throw new Error(`Scale "${v.name}" must alias a Scale token`);
        alias = target.name;
        value = only(target);
      }
      out[v.name] = withDescription(
        {
          css: cssName(v),
          type: v.resolvedType,
          value: typeof value === "number" ? Math.round(value * 100) / 100 : value,
          ...(alias ? { alias } : {}),
          scopes: v.scopes,
        },
        v.description,
      );
    }
    return out;
  }

  // Context: values that change where they are used. App is the default; the
  // template editor sets Editor. Editor values alias Scale tokens.
  if (section === "context") {
    const mode = (name) => {
      const m = X.modes.find((x) => x.name === name);
      if (!m) throw new Error(`The Context collection has no "${name}" mode`);
      return m.modeId;
    };
    const out = {};
    for (const v of inOrder(X)) {
      const value = (modeId, name) => {
        const raw = v.valuesByMode[modeId];
        if (raw && raw.type === "VARIABLE_ALIAS") {
          const target = byId.get(raw.id);
          if (!target || target.variableCollectionId !== S.id)
            throw new Error(`Context "${v.name}" must alias a Scale token in ${name}`);
          return target.name;
        }
        return Math.round(raw * 100) / 100;
      };
      out[v.name] = withDescription(
        {
          css: cssName(v),
          app: value(mode("App"), "App"),
          editor: value(mode("Editor"), "Editor"),
          scopes: v.scopes,
        },
        v.description,
      );
    }
    return out;
  }

  if (section === "textStyles") {
    const unit = (m) =>
      m.unit === "AUTO"
        ? "AUTO"
        : `${Math.round(m.value * 100) / 100}${m.unit === "PERCENT" ? "%" : "px"}`;
    // Inter spells the style "Semi Bold" and Inter Tight "SemiBold".
    const WEIGHT = { Regular: 400, Medium: 500, "Semi Bold": 600, SemiBold: 600 };
    const out = {};
    for (const s of await figma.getLocalTextStylesAsync()) {
      const bound = {};
      for (const [key, field] of [
        ["size", "fontSize"],
        ["weight", "fontWeight"],
        ["family", "fontFamily"],
      ]) {
        const b = s.boundVariables && s.boundVariables[field];
        if (b && byId.get(b.id)) bound[key] = byId.get(b.id).name;
      }
      out[s.name] = withDescription(
        {
          family: s.fontName.family,
          style: s.fontName.style,
          weight: WEIGHT[s.fontName.style],
          size: s.fontSize,
          lineHeight: unit(s.lineHeight),
          letterSpacing: unit(s.letterSpacing),
          textCase: s.textCase,
          leadingTrim: s.leadingTrim,
          bound,
          class:
            ".t-" +
            s.name
              .toLowerCase()
              .replace(/[^a-z0-9/]+/g, "-")
              .replace(/\//g, "-"),
        },
        s.description,
      );
    }
    return out;
  }

  // effectStyles. Shadows keep their bound color; a Glass or background blur
  // layer becomes the style's backdrop (backdrop-filter in code).
  const out = {};
  for (const s of await figma.getLocalEffectStylesAsync()) {
    const glass = s.effects.find((e) => e.type === "GLASS" || e.type === "BACKGROUND_BLUR");
    const backdrop = glass
      ? {
          type: glass.type,
          radius: glass.radius,
          ...(glass.type === "GLASS"
            ? {
                refraction: Math.round(glass.refraction * 100) / 100,
                depth: glass.depth,
                lightAngle: glass.lightAngle,
                lightIntensity: Math.round(glass.lightIntensity * 100) / 100,
                dispersion: Math.round(glass.dispersion * 100) / 100,
                splay: Math.round(glass.splay * 100) / 100,
              }
            : {}),
        }
      : undefined;
    out[s.name] = {
      description: plain(s.description || ""),
      ...(backdrop ? { backdrop } : {}),
      layers: s.effects
        .filter((e) => e.type === "DROP_SHADOW" || e.type === "INNER_SHADOW")
        .map((e) => {
          const b = e.boundVariables && e.boundVariables.color;
          if (!b || !byId.get(b.id))
            throw new Error(`Effect "${s.name}" has a shadow color not bound to a Color token`);
          return {
            type: e.type,
            x: e.offset.x,
            y: e.offset.y,
            blur: e.radius,
            spread: e.spread || 0,
            colorVar: byId.get(b.id).name,
          };
        }),
    };
  }
  return out;
}
