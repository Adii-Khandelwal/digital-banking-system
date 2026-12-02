import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Token contrast, read from app/globals.css so the numbers cannot drift from the CSS.
 * Text pairs need 4.5:1; graphic pairs (input borders) need 3:1.
 */
const css = readFileSync("app/globals.css", "utf8");

function block(start: RegExp): Record<string, string> {
  const m = start.exec(css);
  if (!m) throw new Error(`block not found: ${start}`);
  const body = css.slice(m.index + m[0].length, css.indexOf("}", m.index + m[0].length));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((x) => [x[1], x[2]]));
}

const themes = {
  light: block(/^:root \{/m),
  "dark (data-theme)": block(/:root\[data-theme="dark"\] \{/),
  "dark (prefers-color-scheme)": block(/:root:not\(\[data-theme="light"\]\) \{/),
};

function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(Object.entries(themes))("%s contrast", (_n, t) => {
  for (const bg of ["bg", "surface", "surface-2"])
    for (const fg of ["text", "muted"])
      it(`${fg} on ${bg} is at least 4.5:1`, () => {
        expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
      });
  for (const bg of ["bg", "surface"])
    it(`brand on ${bg} is at least 4.5:1 (links, focus ring)`, () => {
      expect(ratio(t.brand, t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  it("on-brand on brand is at least 4.5:1 (text selection)", () => {
    expect(ratio(t["on-brand"], t.brand)).toBeGreaterThanOrEqual(4.5);
  });
  it("on-solid on solid is at least 4.5:1 (primary buttons)", () => {
    expect(ratio(t["on-solid"], t.solid)).toBeGreaterThanOrEqual(4.5);
  });
  for (const bg of ["bg", "surface", "attention-bg"])
    it(`attention on ${bg} is at least 4.5:1`, () => {
      expect(ratio(t.attention, t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  it("edge on surface is at least 3:1 (input borders)", () => {
    expect(ratio(t.edge, t.surface)).toBeGreaterThanOrEqual(3);
  });
  for (const fg of ["text", "muted", "brand"])
    it(`${fg} on brand-tint is at least 4.5:1 (current item, hovered row)`, () => {
      expect(ratio(t[fg], t["brand-tint"])).toBeGreaterThanOrEqual(4.5);
    });
  for (const bg of ["bg", "surface", "warm-tint"])
    it(`warm on ${bg} is at least 4.5:1`, () => {
      expect(ratio(t.warm, t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  it("text on warm-tint is at least 4.5:1", () => {
    expect(ratio(t.text, t["warm-tint"])).toBeGreaterThanOrEqual(4.5);
  });
  for (const bg of ["bg", "surface", "surface-2", "positive-bg"])
    it(`positive on ${bg} is at least 4.5:1 (money in)`, () => {
      expect(ratio(t.positive, t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  for (const fg of ["on-deep", "on-deep-muted"])
    it(`${fg} on brand-deep is at least 4.5:1 (passbook cover)`, () => {
      expect(ratio(t[fg], t["brand-deep"])).toBeGreaterThanOrEqual(4.5);
    });
  it("on-solid on solid-hover is at least 4.5:1 (hovered primary button)", () => {
    expect(ratio(t["on-solid"], t["solid-hover"])).toBeGreaterThanOrEqual(4.5);
  });
  for (let i = 1; i <= 6; i++)
    it(`avatar tint ${i} text is at least 4.5:1`, () => {
      expect(ratio(t[`av${i}-fg`], t[`av${i}-bg`])).toBeGreaterThanOrEqual(4.5);
    });
  it("every token block defines the same names", () => {
    expect(Object.keys(t).sort()).toEqual(Object.keys(themes.light).sort());
  });
});
