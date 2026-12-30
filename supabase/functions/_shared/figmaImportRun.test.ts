// What a run hands back, with Figma and the database standing in. The walk
// itself is importFrame's, tested beside it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { at, text } from "./autoLayoutFixtures.ts";
import type { FigmaNode } from "./extract.ts";
import { importResponse, runFigmaImport, type ImportMode } from "./figmaImportRun.ts";

const HEADLINE = text("1:2", "Doors open at six", 40, 40, 320, 40, "WIDTH_AND_HEIGHT");
const CARD: FigmaNode = {
  id: "1:1",
  name: "Card",
  type: "FRAME",
  ...at(0, 0, 400, 300),
  clipsContent: true,
  fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
  effects: [],
  children: [HEADLINE],
};

/** A signed-in company whose uploads all land. */
const db = {
  from: () => {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: { access_token: "token" } }),
    };
    return query;
  },
  storage: { from: () => ({ upload: async () => ({ error: null }) }) },
} as unknown as Parameters<typeof runFigmaImport>[0]["db"];

/** Figma, holding this one layer and drawing whatever it is asked to. */
function figma(root: FigmaNode) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const { hostname, pathname, searchParams } = new URL(url);
      if (hostname !== "api.figma.com") return new Response("png");
      if (pathname.endsWith("/nodes")) {
        return Response.json({ nodes: { [root.id]: { document: root } } });
      }
      const ids = searchParams.get("ids")!.split(",");
      const images = Object.fromEntries(ids.map((id) => [id, "https://renders.test/a.png"]));
      return Response.json({ images });
    }),
  );
}
afterEach(() => vi.unstubAllGlobals());

async function respond(root: FigmaNode, mode: ImportMode) {
  figma(root);
  const url = `https://www.figma.com/design/abcdefghijklmnopqrstuv/File?node-id=${root.id.replace(":", "-")}`;
  const run = await runFigmaImport({ db, companyId: "c1", url, mode });
  return importResponse(run, () => []);
}

// The browser reads a narrowed font's width off them (src/lib/figma/
// drawnWidth.ts), and a graphic's plate is composed from them.
describe("the layers a response carries", () => {
  it.each([
    ["a graphic", "template", CARD],
    ["a pasted frame", "elements", CARD],
    ["a text pasted on its own", "elements", HEADLINE],
  ] as const)("are the ones %s was read from", async (_, mode, root) => {
    const { tree } = await respond(root, mode);
    expect(tree).toMatchObject({ id: root.id, absoluteBoundingBox: root.absoluteBoundingBox });
    const line = {
      type: "TEXT",
      style: { textAutoResize: "WIDTH_AND_HEIGHT" },
      lines: { count: 1 },
    };
    expect(root === CARD ? (tree as FigmaNode).children![0] : tree).toMatchObject(line);
  });

  it("come without what only the walk needed", async () => {
    const { tree } = await respond(HEADLINE, "elements");
    expect(tree).not.toHaveProperty("characters");
  });
});
