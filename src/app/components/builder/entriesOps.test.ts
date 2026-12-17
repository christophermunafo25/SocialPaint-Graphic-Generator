import { describe, expect, it } from "vitest";
import {
  addEntriesPatch,
  addEntryPatch,
  duplicateFields,
  removeEntriesPatch,
  removeEntryPatch,
  renameEntryPatch,
  renamedEntryKeys,
  requiredPatch,
  setEntryPatch,
  worstCaseFieldValues,
} from "./fieldOps";
import { memberValue } from "@/lib/templates/joinedLine";
import type { TemplateField } from "@/lib/types";

const text = (over: Partial<TemplateField> = {}): TemplateField => ({
  id: "f-role",
  label: "Role",
  fieldKey: "role",
  type: "text",
  x: 0,
  y: 0,
  width: 936,
  height: 52,
  ...over,
});

describe("joined line operations", () => {
  it("Add entries makes the field its first entry and adds a second", () => {
    const role = text({ placeholder: "Your role" });
    expect(addEntriesPatch(role, [role])).toEqual({
      entries: [
        { key: "role_2", label: "Role", placeholder: "Your role" },
        { key: "entry_2", label: "Entry 2" },
      ],
      placeholder: undefined,
    });
  });

  it("mints entry keys no field or entry in the template holds", () => {
    const title = text({ id: "f-title", label: "Title", fieldKey: "title" });
    const role = text({
      entries: [
        { key: "speaker_title", label: "Speaker title" },
        { key: "organization", label: "Organization" },
      ],
    });
    const fields = [title, role];
    const renamed = renameEntryPatch(role, fields, 0, "Title");
    expect(renamed.entries![0]).toEqual({ key: "title_2", label: "Title" });
    // Its own other entries are taken too.
    expect(renameEntryPatch(role, fields, 0, "Organization").entries![0].key).toBe(
      "organization_2",
    );
    // Keeping its own key is fine.
    expect(renameEntryPatch(role, fields, 1, "Organization").entries![1].key).toBe("organization");
    expect(addEntryPatch(role, fields).entries![2]).toEqual({ key: "entry_3", label: "Entry 3" });
  });

  it("sets an entry's placeholder and Required, dropping what is empty", () => {
    const role = text({
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization", placeholder: "Org" },
      ],
    });
    expect(setEntryPatch(role, 1, { optional: true }).entries![1]).toEqual({
      key: "organization",
      label: "Organization",
      placeholder: "Org",
      optional: true,
    });
    expect(setEntryPatch(role, 1, { placeholder: "" }).entries![1]).toEqual({
      key: "organization",
      label: "Organization",
    });
  });

  it("removing an entry down to one makes the field one value again", () => {
    const role = text({
      joiner: " | ",
      entries: [
        { key: "title", label: "Title", placeholder: "Your title" },
        { key: "organization", label: "Organization" },
        { key: "city", label: "City" },
      ],
    });
    expect(removeEntryPatch(role, 2).entries).toHaveLength(2);
    const two = { ...role, entries: role.entries!.slice(0, 2) };
    expect(removeEntryPatch(two, 1)).toEqual({
      entries: undefined,
      joiner: undefined,
      placeholder: "Your title",
    });
    expect(removeEntriesPatch(two)).toEqual({
      entries: undefined,
      joiner: undefined,
      placeholder: "Your title",
    });
  });

  it("names the caption tags a rename moves", () => {
    const role = text({
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    });
    const patch = renameEntryPatch(role, [role], 1, "Company");
    expect(renamedEntryKeys(role, patch)).toEqual([["organization", "company"]]);
    expect(renamedEntryKeys(role, { label: "x" })).toEqual([]);
    expect(renamedEntryKeys(role, removeEntryPatch(role, 1))).toEqual([]);
  });

  it("a duplicate gets entry keys of its own", () => {
    const role = text({
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    });
    const [copy] = duplicateFields([role], [role]);
    expect(copy.fieldKey).not.toBe("role");
    expect(copy.entries!.map((e) => e.key)).toEqual(["title_2", "organization_2"]);
    expect(copy.entries!.map((e) => e.label)).toEqual(["Title", "Organization"]);
  });

  it("the longest entry fills a joined line about as long as its limit", () => {
    const role = text({
      maxLength: 60,
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    });
    const values = worstCaseFieldValues(role);
    expect(Object.keys(values)).toEqual(["title", "organization"]);
    const line = memberValue(role, values)!;
    expect(line.length).toBeLessThanOrEqual(60);
    expect(line.length).toBeGreaterThan(54);
  });
});

describe("requiredPatch", () => {
  const line = text({
    entries: [
      { key: "title", label: "Title", optional: true },
      { key: "organization", label: "Organization", optional: true },
    ],
  });

  it("makes a line every entry of which is optional required, entries and all", () => {
    expect(requiredPatch({ ...line, optional: true }, true)).toEqual({
      optional: undefined,
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    });
  });

  it("leaves the entries as they are otherwise", () => {
    const some = text({
      optional: true,
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization", optional: true },
      ],
    });
    expect(requiredPatch(some, true)).toEqual({ optional: undefined });
    expect(requiredPatch(line, false)).toEqual({ optional: true });
    expect(requiredPatch(text(), true)).toEqual({ optional: undefined });
  });
});
