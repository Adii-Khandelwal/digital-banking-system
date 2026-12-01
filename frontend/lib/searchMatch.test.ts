import { describe, expect, it } from "vitest";
import { matchesAll } from "./searchMatch";

describe("matchesAll", () => {
  it("matches at word start only", () => {
    expect(matchesAll("Bob Test", "bob")).toBe(true);
    expect(matchesAll("Jacob", "bob")).toBe(false);
    expect(matchesAll("Bob Test", "te")).toBe(true);
    expect(matchesAll("Anna-Marie", "marie")).toBe(true);
  });
  it("requires every word", () => {
    expect(matchesAll("Bob Test", "bob zz")).toBe(false);
  });
  it("empty query matches all", () => {
    expect(matchesAll("anything", "")).toBe(true);
    expect(matchesAll("anything", "   ")).toBe(true);
  });
});
