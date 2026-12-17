import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import { entryAsField, lineOfEntry, withEntryFields } from "./entryFields";
import { isRequiredField } from "./fieldRules";
import { withLineText, memberValue } from "./joinedLine";

const base = (over: Partial<TemplateField>): TemplateField => ({
  id: "f",
  label: "Field",
  fieldKey: "field",
  type: "text",
  x: 0,
  y: 0,
  width: 100,
  height: 40,
  ...over,
});

const name = base({ id: "f-name", label: "Name", fieldKey: "name" });
const role = base({
  id: "f-role",
  label: "Role",
  fieldKey: "role",
  type: "multiline",
  maxLength: 60,
  entries: [
    { key: "title", label: "Title", placeholder: "Your title" },
    { key: "organization", label: "Organization", optional: true },
  ],
});

describe("withEntryFields", () => {
  it("puts a joined line's entries in its place, in order", () => {
    const form = withEntryFields([name, role]);
    expect(form.map((f) => f.fieldKey)).toEqual(["name", "title", "organization"]);
    expect(form[0]).toBe(name);
  });

  it("makes each entry a single-line text field keyed, named and required as the entry", () => {
    const [title, org] = withEntryFields([role]);
    expect(title).toMatchObject({
      id: "f-role-title",
      fieldKey: "title",
      label: "Title",
      type: "text",
      placeholder: "Your title",
      maxLength: 60,
    });
    expect(title.entries).toBeUndefined();
    expect(isRequiredField(title)).toBe(true);
    expect(isRequiredField(org)).toBe(false);
    expect(isRequiredField(entryAsField({ ...role, optional: true }, role.entries![0]))).toBe(
      false,
    );
  });
});

describe("lineOfEntry", () => {
  it("finds the joined line an entry key belongs to", () => {
    expect(lineOfEntry([name, role], "organization")).toBe(role);
    expect(lineOfEntry([name, role], "name")).toBeUndefined();
  });
});

describe("withLineText", () => {
  it("puts a candidate line in a joined line's first entry", () => {
    const values = withLineText(role, { title: "a", organization: "b", name: "Ana" }, "CEO, Acme");
    expect(values).toEqual({ title: "CEO, Acme", organization: "", name: "Ana" });
    expect(memberValue(role, values)).toBe("CEO, Acme");
  });

  it("puts it under the key of any other field", () => {
    expect(withLineText(name, {}, "Ana")).toEqual({ name: "Ana" });
  });
});
