import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * Token contrast, read from app/globals.css so the numbers cannot drift from the CSS.
 * Text pairs need 4.5:1; graphic pairs (input borders) need 3:1.
 */
const css = readFileSync("app/globals.css", "utf8");

/** OKLCH (L in %) to sRGB hex, so the tokens can be authored in OKLCH and still be measured. */
function toHex(L: number, C: number, H: number): string {
  L /= 100;
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return "#" + lin.map((x) => { const c = Math.min(1, Math.max(0, x)); const g = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; return Math.round(g * 255).toString(16).padStart(2, "0"); }).join("");
}

function block(start: RegExp): Record<string, string> {
  const m = start.exec(css);
  if (!m) throw new Error(`block not found: ${start}`);
  const body = css.slice(m.index + m[0].length, css.indexOf("}", m.index + m[0].length));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)/gi)].map((x) => [x[1], toHex(+x[2], +x[3], +x[4])]));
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
  for (const bg of ["paper", "surface", "surface-2"])
    for (const fg of ["ink", "muted"])
      it(`${fg} on ${bg} is at least 4.5:1`, () => {
        expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
      });
  for (const bg of ["paper", "surface"])
    it(`brand on ${bg} is at least 4.5:1 (links, focus ring)`, () => {
      expect(ratio(t["teal-700"], t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  it("on-brand on brand is at least 4.5:1 (text selection)", () => {
    expect(ratio(t["on-teal"], t["teal-700"])).toBeGreaterThanOrEqual(4.5);
  });
  it("on-solid on solid is at least 4.5:1 (primary buttons)", () => {
    expect(ratio(t["on-solid"], t.solid)).toBeGreaterThanOrEqual(4.5);
  });
  for (const bg of ["paper", "surface", "attention-bg"])
    it(`attention on ${bg} is at least 4.5:1`, () => {
      expect(ratio(t.attention, t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  it("edge on surface is at least 3:1 (input borders)", () => {
    expect(ratio(t["rule-strong"], t.surface)).toBeGreaterThanOrEqual(3);
  });
  for (const fg of ["ink", "muted", "teal-700"])
    it(`${fg} on brand-tint is at least 4.5:1 (current item, hovered row)`, () => {
      expect(ratio(t[fg], t["teal-100"])).toBeGreaterThanOrEqual(4.5);
    });
  for (const bg of ["paper", "surface", "brass-100"])
    it(`warm on ${bg} is at least 4.5:1`, () => {
      expect(ratio(t["brass-text"], t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  it("text on warm-tint is at least 4.5:1", () => {
    expect(ratio(t.ink, t["brass-100"])).toBeGreaterThanOrEqual(4.5);
  });
  for (const bg of ["paper", "surface", "surface-2", "positive-bg"])
    it(`positive on ${bg} is at least 4.5:1 (money in)`, () => {
      expect(ratio(t.positive, t[bg])).toBeGreaterThanOrEqual(4.5);
    });
  for (const fg of ["on-deep", "on-deep-muted"])
    it(`${fg} on brand-deep is at least 4.5:1 (passbook cover)`, () => {
      expect(ratio(t[fg], t["teal-900"])).toBeGreaterThanOrEqual(4.5);
    });
  it("on-solid on solid-hover is at least 4.5:1 (hovered primary button)", () => {
    expect(ratio(t["on-solid"], t["solid-hover"])).toBeGreaterThanOrEqual(4.5);
  });
  for (let i = 1; i <= 6; i++)
    it(`avatar tint ${i} text is at least 4.5:1`, () => {
      expect(ratio(t[`av${i}-fg`], t[`av${i}-bg`])).toBeGreaterThanOrEqual(4.5);
    });
  it("rule-strong on paper is at least 3:1 (field borders on the page)", () => {
    expect(ratio(t["rule-strong"], t.paper)).toBeGreaterThanOrEqual(3);
  });
  it("brass-500 on teal-900 is at least 3:1 (engraving frame on the passbook cover)", () => {
    expect(ratio(t["brass-500"], t["teal-900"])).toBeGreaterThanOrEqual(3);
  });
  it("muted on teal-100 (secondary text on a tinted surface)", () => {
    expect(ratio(t.muted, t["teal-100"])).toBeGreaterThanOrEqual(4.5);
  });
  it("every token block defines the same names", () => {
    expect(Object.keys(t).sort()).toEqual(Object.keys(themes.light).sort());
  });
});
