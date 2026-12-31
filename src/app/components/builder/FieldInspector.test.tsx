import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateField, TemplateVariant, VariantFieldOverride } from "@/lib/types";
import { applyVariant } from "@/lib/templates/variants";
import { FieldInspector } from "./FieldInspector";

const brand = vi.hoisted(() => ({
  kit: {
    colors: [
      { key: "ink", name: "Ink", hex: "#0B0C0E" },
      { key: "sky", name: "Sky", hex: "#3D7BFF" },
    ],
    fonts: [],
    typeStyles: [],
  },
}));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => ({ company: { id: "co-1" } }) }));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => ({ kit: brand.kit, assets: [] }) }));
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "builder" }, navigate: vi.fn() }),
}));

const INK = "#F2F3F0";
const field = (over: Partial<TemplateField>): TemplateField =>
  ({
    id: "f1",
    label: "Topic",
    fieldKey: "topic",
    type: "text",
    x: 0,
    y: 0,
    width: 200,
    height: 60,
    colorHex: INK,
    ...over,
  }) as TemplateField;
const pill = (over: Partial<TemplateField> = {}) => field({ plateColor: "#FFFFFF14", ...over });
const shape = (over: Partial<TemplateField> = {}) =>
  field({ type: "shape", shape: "rect", static: true, colorHex: "#D9D9D9", ...over });

/** The inspector with the field it edits held in state, as the builder holds
 * it. `patches` has what each control wrote. */
function setup(start: TemplateField, look?: VariantFieldOverride) {
  const patches: Array<Partial<TemplateField>> = [];
  const overrides: Array<VariantFieldOverride | null> = [];
  const now = { field: start };
  function Host() {
    const [f, setF] = React.useState(start);
    const [over, setOver] = React.useState<VariantFieldOverride>(look ?? {});
    now.field = f;
    const variant = {
      id: "dark",
      name: "Dark",
      overrides: { [f.fieldKey]: over },
    } as unknown as TemplateVariant;
    return (
      <FieldInspector
        field={f}
        allFields={[f]}
        canvasWidth={1080}
        canvasHeight={1080}
        onChange={(patch: Partial<TemplateField>) => {
          patches.push(patch);
          setF((cur) => ({ ...cur, ...patch }));
        }}
        onDelete={() => {}}
        onBringToFront={() => {}}
        onSendToBack={() => {}}
        {...(look && {
          variantMode: {
            variant,
            label: "Variation 2",
            merged: applyVariant(f, variant),
            onOverride: (o: VariantFieldOverride | null) => {
              overrides.push(o);
              setOver((cur) => ({ ...cur, ...o }));
            },
          },
        })}
      />
    );
  }
  render(<Host />);
  return { patches, overrides, now };
}

const section = (id: string) => document.querySelector<HTMLElement>(`[data-section="${id}"]`);
const commit = async (input: HTMLElement, value: string) => {
  await userEvent.click(input);
  await userEvent.clear(input);
  await userEvent.type(input, `${value}{Enter}`);
};

// A line is a thin rect, and one from Figma is often 1.5px.
describe("a line's thickness", () => {
  const size = (name: string) => screen.getByRole("textbox", { name });

  it("shows its decimals and takes them", async () => {
    const { patches } = setup(shape({ width: 300, height: 1.5 }));
    expect(size("Height")).toHaveProperty("value", "1.5");
    expect(size("Width")).toHaveProperty("value", "300");
    await commit(size("Height"), "2.25");
    await commit(size("Height"), "0.4");
    expect(patches).toEqual([{ height: 2.25 }, { height: 1 }]);
  });

  it("takes them on a rectangle that is thicker still, and rounds a card's sides", async () => {
    const { patches } = setup(shape({ width: 300, height: 8 }));
    await commit(size("Height"), "1.5");
    await commit(size("Height"), "40.4");
    await commit(size("Width"), "120.6");
    expect(patches).toEqual([{ height: 1.5 }, { height: 40 }, { width: 121 }]);
  });

  it("follows the length with its decimals when the two are linked", async () => {
    const { patches } = setup(shape({ width: 300, height: 1.5 }));
    await userEvent.click(screen.getByRole("button", { name: "Keep the proportions" }));
    await commit(size("Width"), "350");
    expect(patches).toEqual([{ width: 350, height: 1.75 }]);
  });

  it("brings the decimals of its place with it", async () => {
    const { patches } = setup(shape({ x: 100, y: 298.5, width: 300, height: 1.5 }));
    expect(size("Y position")).toHaveProperty("value", "298.5");
    await commit(size("Y position"), "310.25");
    await userEvent.click(screen.getByRole("button", { name: "Align bottom edge of canvas" }));
    expect(patches).toEqual([{ y: 310.25 }, { y: 1078.5 }]);
  });

  it("leaves the place of everything else in whole pixels", async () => {
    const { patches } = setup(shape({ x: 100, y: 298.5, width: 300, height: 41.5 }));
    expect(size("Y position")).toHaveProperty("value", "299");
    await userEvent.click(screen.getByRole("button", { name: "Align bottom edge of canvas" }));
    expect(patches).toEqual([{ y: 1039 }]);
  });

  it("is for rectangles alone", async () => {
    const { patches } = setup(shape({ shape: "ellipse", width: 40, height: 8 }));
    await commit(size("Height"), "1.6");
    expect(patches).toEqual([{ height: 2 }]);
  });
});

describe("a pill's outline", () => {
  it("is offered once the text has a plate", () => {
    setup(field({}));
    expect(section("stroke")).toBeNull();
  });

  it("starts at 2px, inside, in the text's color", async () => {
    const { patches, now } = setup(pill());
    await userEvent.click(screen.getByRole("button", { name: "Add stroke" }));
    expect(patches).toEqual([{ strokeColor: INK, strokeWidthPx: 2 }]);
    expect(now.field.strokeAlign).toBeUndefined();
    expect(screen.getByRole("textbox", { name: "Stroke width" })).toHaveProperty("value", "2");
  });

  // An imported stop is rgba() where it is see-through.
  it.each(["#3D7BFF", "#3D7BFF80", "rgba(61, 123, 255, 0.5)"])(
    "starts in a gradient's first color, written %s",
    async (color) => {
      const { patches } = setup(
        pill({
          colorHex: undefined,
          textGradient: {
            angle: 90,
            stops: [
              { position: 0, color },
              { position: 1, color: "#0B0C0E" },
            ],
          },
        }),
      );
      await userEvent.click(screen.getByRole("button", { name: "Add stroke" }));
      expect(patches[0].strokeColor).toBe("#3D7BFF");
    },
  );

  it("shows and takes a width with decimals", async () => {
    const { patches } = setup(pill({ strokeColor: "#FFFFFF29", strokeWidthPx: 1.5 }));
    const width = screen.getByRole("textbox", { name: "Stroke width" });
    expect(width).toHaveProperty("value", "1.5");
    await commit(width, "2.25");
    await commit(width, "0.4");
    expect(patches).toEqual([{ strokeWidthPx: 2.25 }, { strokeWidthPx: 1 }]);
  });

  it("moves across the plate's edge", async () => {
    const { patches } = setup(pill({ strokeColor: INK, strokeWidthPx: 2 }));
    const group = within(section("stroke")!);
    await userEvent.click(group.getByText("Outside"));
    await userEvent.click(group.getByText("Inside"));
    expect(patches).toEqual([{ strokeAlign: "outside" }, { strokeAlign: undefined }]);
  });

  it.each([
    ["Remove stroke", "#FFFFFF14"],
    ["Remove plate", undefined],
  ])("%s takes its color, width and position with it", async (name, plateColor) => {
    const { now } = setup(pill({ strokeColor: INK, strokeWidthPx: 3, strokeAlign: "outside" }));
    await userEvent.click(screen.getByRole("button", { name }));
    expect(now.field.plateColor).toBe(plateColor);
    expect(now.field.strokeColor).toBeUndefined();
    expect(now.field.strokeWidthPx).toBeUndefined();
    expect(now.field.strokeAlign).toBeUndefined();
  });
});

describe("a plate's opacity", () => {
  it("is a number beside its color, and leaves the color alone", async () => {
    const { patches } = setup(pill());
    const opacity = screen.getByRole("textbox", { name: "Plate opacity" });
    expect(opacity).toHaveProperty("value", "8");
    await commit(opacity, "50");
    await commit(opacity, "100");
    await commit(opacity, "0");
    expect(patches.map((p) => p.plateColor)).toEqual(["#FFFFFF80", "#FFFFFF", "#FFFFFF00"]);
  });

  it("stays when a new color is typed", () => {
    const { now } = setup(pill());
    const hex = screen.getByRole("textbox", { name: "Plate hex value" });
    fireEvent.focus(hex);
    fireEvent.change(hex, { target: { value: "3D7BFF" } });
    fireEvent.blur(hex);
    expect(now.field.plateColor).toBe("#3D7BFF14");
  });
});

describe("a color picked from the swatches", () => {
  const sky = () => screen.getByRole("button", { name: "Use brand color Sky" });
  const glow = (color: string) =>
    shape({ effects: [{ type: "dropShadow", x: 0, y: 0, blur: 32, color }] });
  const openGlow = async () => {
    await userEvent.click(screen.getByRole("button", { name: /^Glow/ }));
    await userEvent.click(screen.getByRole("button", { name: "Edit glow color" }));
  };
  const recent = { list: "" };
  beforeEach(() => {
    recent.list = "[]";
    vi.stubGlobal("localStorage", {
      getItem: () => recent.list,
      setItem: (_: string, list: string) => void (recent.list = list),
    });
  });
  afterEach(() => void vi.unstubAllGlobals());

  it("keeps a plate and its outline as see-through as they were", async () => {
    const { patches } = setup(pill({ strokeColor: "#FFFFFF29", strokeWidthPx: 1.5 }));
    await userEvent.click(screen.getByRole("button", { name: "Edit plate color" }));
    await userEvent.click(sky());
    await userEvent.click(screen.getByRole("button", { name: "Edit plate color" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit stroke color" }));
    await userEvent.click(sky());
    expect(patches).toEqual([{ plateColor: "#3D7BFF14" }, { strokeColor: "#3D7BFF29" }]);
  });

  it("brings back a plate and an outline that are at 0%", async () => {
    const { patches } = setup(pill({ plateColor: "#FFFFFF00", strokeColor: "#FFFFFF00" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit plate color" }));
    await userEvent.click(sky());
    await userEvent.click(screen.getByRole("button", { name: "Edit plate color" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit stroke color" }));
    await userEvent.click(sky());
    expect(patches).toEqual([{ plateColor: "#3D7BFF" }, { strokeColor: "#3D7BFF" }]);
  });

  it("is the color the picker's own opacity then changes", async () => {
    recent.list = '["#FF8800"]';
    const { now } = setup(pill());
    await userEvent.click(screen.getByRole("button", { name: "Edit plate color" }));
    const opacity = screen.getByRole("textbox", { name: "Color opacity" });
    await userEvent.click(screen.getByRole("button", { name: "Use recent color #FF8800" }));
    await commit(opacity, "50");
    expect(now.field.plateColor).toBe("#FF880080");
    await userEvent.click(sky());
    await commit(opacity, "20");
    expect(now.field.plateColor).toBe("#3D7BFF33");
  });

  it("keeps an effect's opacity, the color it already has included", async () => {
    const { patches, now } = setup(glow("#3D7BFF99"));
    await openGlow();
    expect(sky().getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(sky());
    expect(now.field.effects).toEqual(glow("#3D7BFF99").effects);
    await userEvent.click(screen.getByRole("button", { name: "Use brand color Ink" }));
    expect(patches[patches.length - 1]).toEqual({ effects: glow("#0B0C0E99").effects });
  });

  it("changes the color alone when it is a recent one", async () => {
    recent.list = '["#FF8800CC"]';
    const { patches } = setup(pill());
    await userEvent.click(screen.getByRole("button", { name: "Edit plate color" }));
    await userEvent.click(screen.getByRole("button", { name: "Use recent color #FF8800CC" }));
    expect(patches).toEqual([{ plateColor: "#FF880014" }]);
  });

  it.each([
    ["nothing for a brand color, however see-through", "#3D7BFF99", []],
    ["any other as a color alone", "#FF880099", ["#FF8800"]],
  ])("leaves in Recent %s", async (_, color, list) => {
    setup(glow(color));
    await openGlow();
    await userEvent.keyboard("{Escape}");
    expect(JSON.parse(recent.list)).toEqual(list);
  });

  it("still replaces an element's own fill whole, its opacity included", async () => {
    const { patches } = setup(shape({ colorHex: "#FF880099" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit fill" }));
    await userEvent.keyboard("{Escape}");
    expect(JSON.parse(recent.list)).toEqual(["#FF880099"]);
    await userEvent.click(screen.getByRole("button", { name: "Edit fill" }));
    await userEvent.click(sky());
    expect(patches).toEqual([{ colorHex: "#3D7BFF", textGradient: undefined }]);
  });
});

describe("a font width between the named ones", () => {
  const narrowed = field({
    fontFamily: "Bricolage Grotesque",
    fontWeight: 600,
    fontStretch: "82.25%",
  });
  const style = () => screen.getByRole("combobox", { name: "Font style" });
  const pick = async (name: string) => {
    await userEvent.click(style());
    fireEvent.pointerDown(screen.getByRole("option", { name }));
  };

  it("is named in the style, and stays when another weight is picked", async () => {
    const { now } = setup(narrowed);
    expect(style().textContent).toBe("SemiBold 82.25%");
    await pick("Bold 82.25%");
    expect(now.field).toMatchObject({ fontWeight: 700, fontStretch: "82.25%" });
    expect(style().textContent).toBe("Bold 82.25%");
  });

  it("gives way to the normal one when that is picked", async () => {
    const { now } = setup(narrowed);
    await pick("Bold");
    expect(now.field).toMatchObject({ fontWeight: 700, fontStretch: undefined });
  });

  it.each([
    ["Open Sans", "82.25%"],
    ["Lora", undefined],
  ])("goes to %s as %s", async (family, fontStretch) => {
    const { now } = setup(narrowed);
    await userEvent.click(screen.getByRole("combobox", { name: "Font family" }));
    fireEvent.pointerDown(screen.getByRole("option", { name: family }));
    expect(now.field).toMatchObject({ fontFamily: family, fontWeight: 600, fontStretch });
  });
});

describe("a shape's stroke", () => {
  it("starts as it did", async () => {
    const { patches } = setup(shape());
    await userEvent.click(screen.getByRole("button", { name: "Add stroke" }));
    expect(patches).toEqual([{ strokeColor: "#111111", strokeWidthPx: 2 }]);
  });

  it("shows and takes a width with decimals", async () => {
    const { patches } = setup(shape({ strokeColor: INK, strokeWidthPx: 1.5 }));
    const width = screen.getByRole("textbox", { name: "Stroke width" });
    expect(width).toHaveProperty("value", "1.5");
    await commit(width, "2.25");
    await commit(width, "0.4");
    expect(patches).toEqual([{ strokeWidthPx: 2.25 }, { strokeWidthPx: 1 }]);
  });
});

describe("a look", () => {
  const outlined = pill({ strokeColor: "#FFFFFF29", strokeWidthPx: 1.5 });

  it("has a color and an opacity for the plate and for the outline", async () => {
    const { overrides, patches } = setup(outlined, {});
    const plate = within(section("look-plate")!);
    const stroke = within(section("look-stroke")!);
    expect(plate.getByRole("heading").textContent).toBe("Plate · Variation 2");
    expect(stroke.getByRole("heading").textContent).toBe("Stroke · Variation 2");
    expect(plate.getByRole("textbox", { name: "Plate opacity" })).toHaveProperty("value", "8");
    // Hidden here, and nowhere else.
    await commit(stroke.getByRole("textbox", { name: "Stroke opacity" }), "0");
    expect(overrides).toEqual([{ strokeColor: "#FFFFFF00" }]);
    expect(patches).toEqual([]);
  });

  it("keeps the plate see-through when it takes a new color", async () => {
    const { overrides } = setup(outlined, {});
    const plate = within(section("look-plate")!);
    await userEvent.click(plate.getByRole("button", { name: "Edit plate color" }));
    await userEvent.click(screen.getByRole("button", { name: "Use brand color Sky" }));
    expect(overrides).toEqual([{ plateColor: "#3D7BFF14" }]);
    // The picker's own opacity is the row's.
    const opacity = screen.getByRole("textbox", { name: "Color opacity" });
    expect(opacity).toHaveProperty("value", "8");
    await commit(opacity, "60");
    await commit(opacity, "100");
    expect(overrides.slice(1)).toEqual([{ plateColor: "#3D7BFF99" }, { plateColor: "#3D7BFF" }]);
  });

  it("offers no outline to a pill whose template has none", () => {
    setup(pill(), {});
    expect(section("look-plate")).not.toBeNull();
    expect(section("look-stroke")).toBeNull();
  });
});
