import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import {
  DEFAULT_JOINER,
  everyEntryOptional,
  joinedEntries,
  joinedPlaceholder,
  memberValue,
  valueSlots,
} from "./joinedLine";
import { isRequiredField } from "./fieldRules";

const role: TemplateField = {
  id: "f-role",
  label: "Role",
  type: "text",
  fieldKey: "role",
  x: 72,
  y: 1200,
  width: 936,
  height: 52,
  entries: [
    { key: "title", label: "Title" },
    { key: "organization", label: "Organization", placeholder: "Your organization" },
  ],
};

describe("joinedEntries", () => {
  it("makes a text or multiline field with two or more entries a joined line", () => {
    expect(joinedEntries(role)).toHaveLength(2);
    expect(joinedEntries({ ...role, type: "multiline" })).toHaveLength(2);
  });

  it("leaves every other field a single value", () => {
    expect(joinedEntries({ ...role, entries: undefined })).toBeUndefined();
    expect(joinedEntries({ ...role, entries: [{ key: "title", label: "Title" }] })).toBeUndefined();
    expect(joinedEntries({ ...role, static: true })).toBeUndefined();
    expect(joinedEntries({ ...role, type: "select" })).toBeUndefined();
    expect(joinedEntries({ ...role, type: "image" })).toBeUndefined();
  });
});

describe("memberValue", () => {
  it("joins the entries that hold text, in order, with the default joiner", () => {
    expect(DEFAULT_JOINER).toBe(", ");
    expect(
      memberValue(role, { title: "Chief Medical Officer", organization: "Mercy Health" }),
    ).toBe("Chief Medical Officer, Mercy Health");
  });

  it("drops an empty entry with its joiner, and trims each entry", () => {
    expect(memberValue(role, { title: "  CEO " })).toBe("CEO");
    expect(memberValue(role, { title: " ", organization: "Acme" })).toBe("Acme");
  });

  it("is undefined when no entry holds text", () => {
    expect(memberValue(role, {})).toBeUndefined();
    expect(memberValue(role, { title: "  ", organization: "" })).toBeUndefined();
    expect(memberValue(role, undefined)).toBeUndefined();
  });

  it("uses the field's own joiner", () => {
    expect(memberValue({ ...role, joiner: " | " }, { title: "CEO", organization: "Acme" })).toBe(
      "CEO | Acme",
    );
  });

  it("never reads the joined field's own key", () => {
    expect(memberValue(role, { role: "Stale value" })).toBeUndefined();
  });

  it("reads any other field's value under its key, untouched", () => {
    const name = { ...role, fieldKey: "name", entries: undefined };
    expect(memberValue(name, { name: "  Ana  " })).toBe("  Ana  ");
    expect(memberValue(name, {})).toBeUndefined();
  });
});

describe("joinedPlaceholder", () => {
  it("joins each entry's placeholder, or its label", () => {
    expect(joinedPlaceholder(role)).toBe("Title, Your organization");
  });

  it("is undefined for a single value", () => {
    expect(joinedPlaceholder({ ...role, entries: undefined })).toBeUndefined();
  });
});

describe("valueSlots", () => {
  it("gives a joined line one slot per entry", () => {
    expect(
      valueSlots({ ...role, entries: [role.entries![0], { ...role.entries![1], optional: true }] }),
    ).toEqual([
      { key: "title", label: "Title", placeholder: undefined, optional: false },
      {
        key: "organization",
        label: "Organization",
        placeholder: "Your organization",
        optional: true,
      },
    ]);
  });

  it("makes every entry optional when the field is", () => {
    expect(valueSlots({ ...role, optional: true }).every((s) => s.optional)).toBe(true);
  });

  it("gives any other field one slot under its key", () => {
    expect(
      valueSlots({ ...role, entries: undefined, placeholder: "Your role", optional: true }),
    ).toEqual([{ key: "role", label: "Role", placeholder: "Your role", optional: true }]);
  });
});

describe("requiredness", () => {
  const orgOptional: TemplateField = {
    ...role,
    entries: [role.entries![0], { ...role.entries![1], optional: true }],
  };

  it("makes a line optional when every entry is", () => {
    const allOptional: TemplateField = {
      ...role,
      entries: role.entries!.map((e) => ({ ...e, optional: true })),
    };
    expect(everyEntryOptional(allOptional)).toBe(true);
    expect(isRequiredField(allOptional)).toBe(false);
    expect(isRequiredField(orgOptional)).toBe(true);
    expect(isRequiredField(role)).toBe(true);
  });
});

describe("the edge functions' copy", () => {
  it("is byte-identical", () => {
    const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)));
    expect(
      read("./joinedLine.ts").equals(read("../../../supabase/functions/_shared/joinedLine.ts")),
    ).toBe(true);
  });
});
