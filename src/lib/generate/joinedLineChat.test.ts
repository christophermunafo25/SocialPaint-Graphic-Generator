// A joined line in the template chat and Generate: asked for, edited,
// checked and repaired entry by entry, painted as one line.

import { describe, expect, it } from "vitest";
import type { GenerateInput, TemplateField, TemplateSchema } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import type { ChatDraft } from "./chat";
import { buildLinkedFields, inputField, linkedFillIn } from "./linkedFields";
import { lineErrors, missingFields, turnDownloadPlan } from "./draftDownload";
import { fillInEntries, tooLongFields } from "./draftView";
import { detailFieldsFor } from "./details";
import { checkAnswer, interviewSteps } from "./interview";
import { measureProposal } from "./measureProposal";
import { repairProposal } from "./repairProposal";
import { standInValues } from "../stores/local/templateChatStandIn";

/** Every character is half the font size wide (layout.test.ts). */
const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "16");
  return text.length * size * 0.5;
};

const field = (over: Partial<TemplateField>): TemplateField => ({
  id: `f-${over.fieldKey ?? "f"}`,
  label: "Headline",
  fieldKey: "headline",
  type: "text",
  x: 0,
  y: 0,
  width: 400,
  height: 100,
  lineHeight: 1,
  fontSizePx: 40,
  minFontSizePx: 18,
  textSizing: "shrink",
  ...over,
});

// At the 18px floor, 44 characters fit the 400px line.
const role = field({
  fieldKey: "role",
  label: "Role",
  entries: [
    { key: "title", label: "Title", placeholder: "Founder" },
    { key: "organization", label: "Organization", placeholder: "Acme", optional: true },
  ],
});

const schema = (fields: TemplateField[]): TemplateSchema => ({
  id: "t-1",
  companyId: "co-1",
  name: "Speaker card",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields,
  captionTemplate: "",
  createdAt: "2026-12-16T00:00:00Z",
  updatedAt: "2026-12-16T00:00:00Z",
});

const draft = (values: Record<string, string>, id = "a"): ChatDraft => ({
  id,
  proposal: {
    templateId: "t-1",
    templateName: "Speaker card",
    values,
    caption: "",
    why: "",
    imageFieldsNeeded: [],
  },
  schema: schema([field({}), role]),
  canvas: { width: 1080, height: 1350 },
  values,
});

const LONG = { title: "Chief executive officer", organization: "Acme Corporation International" };

/** The line with a limit of 20 characters, joiners included. */
const limited = { ...role, maxLength: 20 };
const limitedDraft = (values: Record<string, string>): ChatDraft => ({
  ...draft(values),
  schema: schema([limited]),
});

describe("the chat's editor", () => {
  it("lists a joined line as its entries, linked across sizes by key", () => {
    const groups = buildLinkedFields([draft({}), draft({}, "b")], { kit: null, photoTargets: {} });
    expect(groups.map((g) => [g.label, g.kind === "text" && g.members.length])).toEqual([
      ["Headline", 2],
      ["Title", 2],
      ["Organization", 2],
    ]);
    expect(inputField(groups[1], [draft({})])).toMatchObject({
      fieldKey: "title",
      label: "Title",
      type: "text",
      placeholder: "Founder",
    });
  });

  it("asks for an empty required entry, and leaves out an optional one first", () => {
    const d = draft({ headline: "Hi" });
    const gaps = linkedFillIn([d], { a: d.values }, { kit: null, photoTargets: {} });
    expect(gaps.map((g) => [g.fieldKey, g.optional])).toEqual([
      ["title", false],
      ["organization", true],
    ]);
  });
});

describe("what a draft still needs", () => {
  it("is missing the required entries it lacks, never the line's own key", () => {
    expect(
      missingFields(draft({ headline: "Hi" }), { headline: "Hi" }).map((f) => f.fieldKey),
    ).toEqual(["title"]);
    expect(missingFields(draft({}), { headline: "Hi", title: "CEO" })).toEqual([]);
    expect(fillInEntries(draft({}), { headline: "Hi" }).map((e) => e.fieldKey)).toEqual([
      "title",
      "organization",
    ]);
  });

  it("counts an entry of spaces as missing", () => {
    expect(
      missingFields(draft({}), { headline: "Hi", title: "   " }).map((f) => f.fieldKey),
    ).toEqual(["title"]);
  });

  it("holds back a line whose entries run past its limit together", () => {
    const over = { title: "Chief of staff", organization: "Northwind" };
    expect(lineErrors(limitedDraft(over), over, null)).toEqual({
      organization: "Title and Organization are 25 characters together and the limit is 20.",
    });
    expect(turnDownloadPlan([limitedDraft(over)], (d) => d.values)).toEqual({
      kind: "fill",
      draftId: "a",
    });
    const fits = { title: "Chief of staff", organization: "Acme" };
    expect(lineErrors(limitedDraft(fits), fits, null)).toEqual({});
    expect(turnDownloadPlan([limitedDraft(fits)], (d) => d.values).kind).toBe("export");
  });

  it("names every entry of a line that is too long", () => {
    expect(tooLongFields(draft(LONG), LONG, null, measure)).toEqual(["title", "organization"]);
    expect(tooLongFields(draft({ title: "CEO" }), { title: "CEO" }, null, measure)).toEqual([]);
  });
});

describe("the interview and Details", () => {
  it("asks for each entry on its own", () => {
    expect(detailFieldsFor(schema([role])).map((f) => [f.fieldKey, f.label, f.optional])).toEqual([
      ["title", "Title", false],
      ["organization", "Organization", true],
    ]);
    expect(interviewSteps(schema([role])).map((s) => s.fieldKey)).toEqual([
      "title",
      "organization",
    ]);
    // No limit, nothing shared.
    expect(interviewSteps(schema([role])).every((s) => s.line === undefined)).toBe(true);
  });

  it("holds an entry's answer to the room its line has left", () => {
    const [title, organization] = interviewSteps(schema([limited]));
    expect(organization.line).toEqual({
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
      joiner: ", ",
      maxLength: 20,
      names: "Title and Organization",
    });
    expect(checkAnswer(title, "x".repeat(21))).toEqual({
      ok: false,
      error: "Title and Organization share 20 characters, so keep this to 20. That's 21.",
    });
    expect(checkAnswer(organization, "Northwind", { title: "Chief of staff" })).toEqual({
      ok: false,
      error: "Title and Organization share 20 characters, so keep this to 4. That's 9.",
    });
    expect(checkAnswer(organization, "Acme", { title: "Chief of staff" })).toEqual({
      ok: true,
      value: "Acme",
    });
    // A skipped entry takes no room.
    expect(checkAnswer(title, "Chief of staff", { organization: null }).ok).toBe(true);
    expect(checkAnswer(organization, "Acme", { title: "Chief of staff, ops" })).toEqual({
      ok: false,
      error:
        "Title and Organization share 20 characters, and Title uses them all. Go back to shorten it.",
    });
  });
});

describe("the local stand-in", () => {
  it("fills entries from their placeholders and keeps the member's details", () => {
    const input = {
      brief: "A speaker card",
      details: [{ fieldKey: "organization", value: "Globex" }],
    } as GenerateInput;
    expect(standInValues(schema([role]), input)).toEqual({
      title: "Founder",
      organization: "Globex",
    });
  });
});

describe("repair", () => {
  const s = schema([role]);

  it("asks for a joined line's entries, each with its share of the line's budget", async () => {
    const budget = measureProposal(s, LONG, null, measure).fields[0].characterBudget ?? 0;
    expect(budget).toBeGreaterThan(10);
    const asked: Array<{ fieldKey: string; characterBudget: number }> = [];
    const out = await repairProposal(
      { templateId: "t-1", values: LONG },
      s,
      null,
      measure,
      async (_t, fields) => {
        asked.push(...fields);
        return { title: "CEO", organization: "Acme" };
      },
    );
    const room = budget - 2;
    expect(asked).toEqual([
      { fieldKey: "title", value: LONG.title, characterBudget: Math.floor((room * 23) / 53) },
      {
        fieldKey: "organization",
        value: LONG.organization,
        characterBudget: Math.floor((room * 30) / 53),
      },
    ]);
    expect(out).toMatchObject({ ok: true, values: { title: "CEO", organization: "Acme" } });
  });

  it("never asks for an entry the member typed, and gives its room to the rest", async () => {
    const budget = measureProposal(s, LONG, null, measure).fields[0].characterBudget ?? 0;
    const asked: Array<{ fieldKey: string; characterBudget: number }> = [];
    await repairProposal(
      { templateId: "t-1", values: LONG },
      s,
      null,
      measure,
      async (_t, fields) => {
        asked.push(...fields);
        return { organization: "Acme" };
      },
      { protectedKeys: new Set(["title"]) },
    );
    expect(asked).toEqual([
      {
        fieldKey: "organization",
        value: LONG.organization,
        characterBudget: Math.max(1, budget - 2 - 23),
      },
    ]);
  });
});
