import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BrandKit, TemplateField } from "@/lib/types";
import { stubWebfonts } from "@/test/webfonts";
import { useFontMeasurer } from "./useFontMeasurer";

const text = (fontFamily: string, over: Partial<TemplateField> = {}): TemplateField => ({
  id: fontFamily,
  fieldKey: "headline",
  label: "Headline",
  type: "text",
  x: 0,
  y: 0,
  width: 400,
  height: 80,
  fontFamily,
  fontWeight: 500,
  ...over,
});

let webfonts: ReturnType<typeof stubWebfonts>;
beforeEach(() => {
  webfonts = stubWebfonts();
});
afterEach(() => {
  vi.restoreAllMocks();
});

/** The hook over a schema with these fields, past the document's own
 * fonts.ready. */
async function measuring(fields: TemplateField[], brandLoading = false) {
  const first = { schema: { fields }, kit: null as BrandKit | null, brandLoading };
  const hook = renderHook((p: typeof first) => useFontMeasurer(p.schema, p.kit, p.brandLoading), {
    initialProps: first,
  });
  await act(async () => {});
  const show = async (next: Partial<typeof first>) => {
    hook.rerender({ ...first, ...next });
    await act(async () => {});
  };
  return {
    remeasure: () => act(() => hook.result.current.remeasure()),
    measurer: () => hook.result.current.measurer,
    edit: (next: TemplateField[]) => show({ schema: { fields: next } }),
    kitArrives: (kit: BrandKit) => show({ kit }),
    brandLoaded: () => show({ brandLoading: false }),
    unmount: hook.unmount,
  };
}

describe("useFontMeasurer", () => {
  it("hands back a new measurer when the fields' font lands, though fonts.ready is long past", async () => {
    const { measurer } = await measuring([text("Hookface One")]);
    const before = measurer();
    await webfonts.land("Hookface One");
    expect(measurer()).not.toBe(before);
  });

  it("hands back a new one when any later face finishes loading", async () => {
    const { measurer } = await measuring([text("Hookface Two")]);
    const before = measurer();
    await webfonts.finishLoading();
    expect(measurer()).not.toBe(before);
  });

  // WebKit fires no loadingdone, so what these two ask again for is all
  // that puts right a face it added or fetched late.
  it("asks again for a schema that draws with the same faces", async () => {
    const { measurer, edit } = await measuring([text("Hookface Three")]);
    await webfonts.land("Hookface Three");
    const before = measurer();
    await edit([text("Hookface Three", { x: 40 })]);
    expect(measurer()).not.toBe(before);
  });

  it("asks again once the brand has added its uploaded fonts", async () => {
    const { measurer, brandLoaded } = await measuring([text("Hookface Eight")], true);
    await webfonts.land("Hookface Eight");
    const before = measurer();
    await brandLoaded();
    expect(measurer()).not.toBe(before);
  });

  it.each<[string, TemplateField, TemplateField]>([
    ["a new family", text("Hookface Four"), text("Hookface Five")],
    ["a new weight", text("Hookface Six"), text("Hookface Six", { fontWeight: 700 })],
  ])("waits for %s an edit brings in", async (_name, was, now) => {
    const { measurer, edit } = await measuring([was]);
    await webfonts.land(was.fontFamily!);
    await edit([now]);
    const before = measurer();
    await webfonts.land(now.fontFamily!);
    expect(measurer()).not.toBe(before);
  });

  it("waits for the font a type style brings in with the brand kit", async () => {
    const { measurer, kitArrives } = await measuring([
      { ...text(""), fontFamily: undefined, typeStyleKey: "heading" },
    ]);
    await kitArrives({
      id: "k1",
      companyId: "c1",
      colors: [],
      guidelines: [],
      typeStyles: [
        { key: "heading", name: "Heading", font: { family: "Hookface Nine", source: "google" } },
      ],
    });
    const before = measurer();
    await webfonts.land("Hookface Nine");
    expect(measurer()).not.toBe(before);
  });

  it("stops listening when it unmounts", async () => {
    const { unmount } = await measuring([text("Hookface Ten")]);
    expect(webfonts.listeners()).toBe(1);
    unmount();
    expect(webfonts.listeners()).toBe(0);
  });

  it("measures again on demand", async () => {
    const { measurer, remeasure } = await measuring([]);
    const before = measurer();
    remeasure();
    expect(measurer()).not.toBe(before);
  });
});
