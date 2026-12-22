// A frame whose rows can't be read as lines still imports: the fields land
// as the walk made them, one per text layer, as before joined lines. The
// line read is replaced here with one that fails part way through.
import { describe, expect, it, vi } from "vitest";
import type { FigmaNode, SuggestedField } from "./extract.ts";

vi.mock("./joinedLineImport.ts", () => ({
  readJoinedLines: (_root: FigmaNode, fields: SuggestedField[], taken: Set<string>) => {
    fields.splice(0, 2);
    taken.clear();
    throw new Error("unreadable");
  },
}));

vi.mock("./http.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./http.ts")>()),
  logError: vi.fn(),
}));

import { importFrame } from "./importFrame.ts";
import { speakingPerson } from "./joinedLineFixtures.ts";

describe("a frame whose rows can't be read as lines", () => {
  it("imports its text layers as the walk made them", () => {
    const out = importFrame(speakingPerson());
    expect(out.fields.map((f) => [f.fieldKey, f.staticValue])).toEqual([
      ["first_name", "First Name"],
      ["last_name", "Last Name"],
      ["title", "Title"],
      ["comma", ","],
      ["organization", "Organization"],
    ]);
    expect(out.fields.some((f) => f.entries)).toBe(false);
    expect(out.lines).toEqual([]);
  });
});
