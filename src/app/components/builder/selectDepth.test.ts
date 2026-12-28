import { describe, expect, it } from "vitest";
import type { LayoutGroup } from "@/lib/types";
import {
  chainOf,
  childrenOf,
  clickTarget,
  parentOf,
  parentsOf,
  reorderIndex,
  stepIn,
  withinSelection,
} from "./selectDepth";

// The Person block: a stack (person) holding a name row (a stack of two
// fields) and a role field; a loose title field outside it.
const fields = [
  { id: "f-first", fieldKey: "first" },
  { id: "f-last", fieldKey: "last" },
  { id: "f-role", fieldKey: "role" },
  { id: "f-title", fieldKey: "title" },
];
const group = (id: string, children: string[]): LayoutGroup => ({
  id,
  name: id,
  mode: "stack",
  direction: "vertical",
  gap: 8,
  anchor: "start",
  align: "center",
  x: 0,
  y: 0,
  crossSize: 100,
  children,
});
const groups = [group("person", ["group:name", "role"]), group("name", ["first", "last"])];

const target = (hit: string, selection: string[]) => clickTarget(hit, selection, fields, groups);

describe("chainOf and parentOf", () => {
  it("lists the groups around an element, outermost first", () => {
    expect(chainOf("f-first", fields, groups)).toEqual(["group:person", "group:name", "f-first"]);
    expect(chainOf("group:name", fields, groups)).toEqual(["group:person", "group:name"]);
    expect(chainOf("f-title", fields, groups)).toEqual(["f-title"]);
    expect(parentOf("f-role", fields, groups)).toBe("group:person");
    expect(parentOf("group:person", fields, groups)).toBeNull();
  });

  it("stops at a cycle instead of looping", () => {
    const loop = [group("a", ["group:b"]), group("b", ["group:a"])];
    expect(chainOf("group:a", fields, loop)).toEqual(["group:b", "group:a"]);
  });
});

describe("clickTarget, as in Figma", () => {
  it("selects the outermost group when nothing inside it is selected", () => {
    expect(target("f-first", [])).toBe("group:person");
    expect(target("f-first", ["f-title"])).toBe("group:person");
    expect(target("f-title", [])).toBe("f-title");
  });

  it("keeps the group selected when you click one of its members again", () => {
    expect(target("f-first", ["group:person"])).toBe("group:person");
    expect(target("f-role", ["group:person"])).toBe("group:person");
  });

  it("selects siblings at the depth you are working at", () => {
    expect(target("f-role", ["group:name"])).toBe("f-role");
    expect(target("f-last", ["group:name"])).toBe("group:name");
    expect(target("f-last", ["f-first"])).toBe("f-last");
  });

  it("selects one level inside the deepest group the click shares with the selection", () => {
    // Working inside the name row, a click on the role (in the person
    // stack, outside the row) selects the role, not the whole person.
    expect(target("f-role", ["f-first"])).toBe("f-role");
    // And from the role, a click on a name field selects the row it is in.
    expect(target("f-first", ["f-role"])).toBe("group:name");
  });

  it("goes back to the top for a click outside the groups you are working in", () => {
    expect(target("f-title", ["f-first"])).toBe("f-title");
  });

  it("selects a group from a click on its own frame, between its children", () => {
    expect(target("group:name", [])).toBe("group:person");
    expect(target("group:name", ["f-role"])).toBe("group:name");
    expect(target("group:name", ["f-first"])).toBe("group:name");
  });

  it("reads the last selected element when the selection spans depths", () => {
    expect(target("f-last", ["f-title", "f-first"])).toBe("f-last");
    expect(target("f-last", ["f-first", "f-title"])).toBe("group:person");
  });
});

describe("stepIn, the double-click", () => {
  it("goes one level in toward what is under the pointer", () => {
    expect(stepIn("group:person", "f-first", fields, groups)).toBe("group:name");
    expect(stepIn("group:name", "f-first", fields, groups)).toBe("f-first");
    expect(stepIn("group:person", "f-role", fields, groups)).toBe("f-role");
  });

  it("goes nowhere from a field, from the frame itself, or from outside", () => {
    expect(stepIn("f-first", "f-first", fields, groups)).toBeUndefined();
    expect(stepIn("group:name", "group:name", fields, groups)).toBeUndefined();
    expect(stepIn("group:name", "f-role", fields, groups)).toBeUndefined();
  });
});

describe("Enter and Shift+Enter", () => {
  it("selects the children of each selected group, in order", () => {
    expect(childrenOf(["group:person"], fields, groups)).toEqual(["group:name", "f-role"]);
    expect(childrenOf(["group:name", "f-title"], fields, groups)).toEqual(["f-first", "f-last"]);
  });

  it("leaves a selection without groups to the field's own Enter", () => {
    expect(childrenOf(["f-first"], fields, groups)).toBeUndefined();
    // A ref to a group that no longer exists selects nothing.
    const stale = [group("person", ["group:gone", "role"])];
    expect(childrenOf(["group:person"], fields, stale)).toEqual(["f-role"]);
  });

  it("selects the group around each element, and keeps one at the top", () => {
    expect(parentsOf(["f-first", "f-last"], fields, groups)).toEqual(["group:name"]);
    expect(parentsOf(["group:name", "f-title"], fields, groups)).toEqual([
      "group:person",
      "f-title",
    ]);
  });

  it("knows what is held by the selection, for a right click", () => {
    expect(withinSelection("f-first", ["group:person"], fields, groups)).toBe(true);
    expect(withinSelection("f-role", ["group:name"], fields, groups)).toBe(false);
  });
});

describe("reorderIndex", () => {
  const box = (x: number, y: number, width = 40, height = 20) => ({ x, y, width, height });

  it("goes before the first member whose centre it has not passed", () => {
    const column = [box(0, 0), box(0, 30), box(0, 60)];
    expect(reorderIndex(column, { x: 20, y: -5 }, true)).toBe(0);
    expect(reorderIndex(column, { x: 20, y: 45 }, true)).toBe(2);
    expect(reorderIndex(column, { x: 20, y: 200 }, true)).toBe(3);
    const row = [box(0, 0), box(50, 0)];
    expect(reorderIndex(row, { x: 30, y: 10 }, false)).toBe(1);
  });

  it("picks the nearest line first in a wrapping stack", () => {
    // Two lines of a horizontal wrap: [0, 1, 2] on top, [3, 4] below.
    const lines = [box(0, 0), box(50, 0), box(100, 0), box(0, 30), box(50, 30)];
    const on = [0, 0, 0, 1, 1];
    expect(reorderIndex(lines, { x: 60, y: 10 }, false, on)).toBe(1);
    expect(reorderIndex(lines, { x: 80, y: 10 }, false, on)).toBe(2);
    expect(reorderIndex(lines, { x: 10, y: 40 }, false, on)).toBe(3);
    expect(reorderIndex(lines, { x: 90, y: 40 }, false, on)).toBe(5);
    expect(reorderIndex(lines, { x: 90, y: 90 }, false, on)).toBe(5);
    expect(reorderIndex(lines, { x: 200, y: -20 }, false, on)).toBe(3);
  });

  it("reads the lines as the layout broke them, wherever a line starts", () => {
    // Held at the end: the second line's one member starts where the first
    // line's last one does, and with the lines read from position it would
    // join the first line.
    const ends = [box(240, 0), box(280, 0), box(280, 30)];
    expect(reorderIndex(ends, { x: 100, y: 40 }, false, [0, 0, 1])).toBe(2);
    // Centred, a short second line starts past the first line's last member.
    const centred = [box(60, 0), box(110, 0), box(150, 30)];
    expect(reorderIndex(centred, { x: 300, y: 40 }, false, [0, 0, 1])).toBe(3);
    expect(reorderIndex(centred, { x: 300, y: 5 }, false, [0, 0, 1])).toBe(2);
  });

  it("does the same down the columns of a vertical wrap", () => {
    const cols = [box(0, 0), box(0, 30), box(50, 0)];
    expect(reorderIndex(cols, { x: 60, y: 40 }, true, [0, 0, 1])).toBe(3);
    expect(reorderIndex(cols, { x: 10, y: 20 }, true, [0, 0, 1])).toBe(1);
  });
});
