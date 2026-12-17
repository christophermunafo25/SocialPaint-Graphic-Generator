import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import {
  entryAsField,
  filledIn,
  joinNames,
  lineLimitErrors,
  lineOfEntry,
  withEntryFields,
} from "./entryFields";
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

describe("lineLimitErrors", () => {
  const limit = (f: TemplateField) => f.maxLength;

  it("says a line's entries run past its limit on the last one holding text", () => {
    const values = { title: "x".repeat(40), organization: "y".repeat(20) };
    expect(lineLimitErrors([name, role], values, limit)).toEqual({
      organization: "Title and Organization are 62 characters together and the limit is 60.",
    });
    expect(
      lineLimitErrors([name, role], { title: "x".repeat(61), organization: " " }, limit),
    ).toEqual({
      title: "Title and Organization are 61 characters together and the limit is 60.",
    });
  });

  it("is quiet for a line within its limit, and for every other field", () => {
    expect(
      lineLimitErrors([role], { title: "x".repeat(40), organization: "y".repeat(18) }, limit),
    ).toEqual({});
    expect(lineLimitErrors([{ ...name, maxLength: 2 }], { name: "Ana" }, limit)).toEqual({});
    expect(lineLimitErrors([role], { title: "x".repeat(70) }, () => undefined)).toEqual({});
  });
});

describe("filledIn", () => {
  const form = withEntryFields([name, role]);

  it("counts an entry once it holds text, never spaces alone", () => {
    expect(filledIn([name, role], { title: "   " }, form[1])).toBe(false);
    expect(filledIn([name, role], { title: " CEO " }, form[1])).toBe(true);
  });

  it("reads any other field as it always has", () => {
    expect(filledIn([name, role], { name: " " }, name)).toBe(true);
    expect(filledIn([name, role], {}, name)).toBe(false);
  });
});

describe("joinNames", () => {
  it("names one, two or more as a sentence reads them", () => {
    expect(joinNames(["Title"])).toBe("Title");
    expect(joinNames(["Title", "Organization"])).toBe("Title and Organization");
    expect(joinNames(["Session", "Room", "Time"])).toBe("Session, Room and Time");
  });
});
