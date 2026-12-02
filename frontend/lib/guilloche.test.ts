import { describe, expect, it } from "vitest";
import { engrave, hashSeed, rng, type GuillocheVariant } from "./guilloche";

const variants: GuillocheVariant[] = ["band", "rosette", "waves", "moire"];

describe("guilloche", () => {
  it("hashes the same text to the same number", () => {
    expect(hashSeed("347739561377")).toBe(hashSeed("347739561377"));
    expect(hashSeed("347739561377")).not.toBe(hashSeed("347739561378"));
  });
  it("the generator is repeatable and stays in range", () => {
    const a = rng(7);
    const b = rng(7);
    for (let i = 0; i < 50; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  for (const v of variants) {
    it(`${v}: same seed, same engraving`, () => {
      expect(engrave(v, "347739561377")).toEqual(engrave(v, "347739561377"));
    });
    it(`${v}: different seeds draw differently`, () => {
      expect(engrave(v, "347739561377").paths.join()).not.toBe(engrave(v, "998877665544").paths.join());
    });
    it(`${v}: density changes the line count`, () => {
      expect(engrave(v, "x", 1.6).paths.length).toBeGreaterThan(engrave(v, "x", 0.6).paths.length);
    });
    it(`${v}: draws finite coordinates only`, () => {
      expect(engrave(v, "x").paths.join()).not.toMatch(/NaN|Infinity/);
    });
  }
});
