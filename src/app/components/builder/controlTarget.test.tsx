import { afterEach, describe, expect, it } from "vitest";
import { isControlTarget } from "./fieldOps";

/** Presses Enter on `el` and reports what the builder's shortcut guard says. */
function enterOn(el: Element): boolean | undefined {
  let seen: boolean | undefined;
  const listen = (e: Event) => {
    seen = isControlTarget(e as KeyboardEvent);
  };
  document.addEventListener("keydown", listen);
  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  document.removeEventListener("keydown", listen);
  return seen;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("isControlTarget", () => {
  it("leaves Enter to a focused button, link or radio", () => {
    document.body.innerHTML =
      '<button>Go</button><a href="#top">Top</a><div role="radio"><span>Center</span></div>';
    expect(enterOn(document.querySelector("button")!)).toBe(true);
    expect(enterOn(document.querySelector("a")!)).toBe(true);
    expect(enterOn(document.querySelector("span")!)).toBe(true);
  });

  it("gives the canvas its Enter everywhere else", () => {
    document.body.innerHTML = '<main><div id="canvas"></div></main>';
    expect(enterOn(document.getElementById("canvas")!)).toBe(false);
    expect(enterOn(document.body)).toBe(false);
  });
});
