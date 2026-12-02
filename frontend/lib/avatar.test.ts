import { describe, expect, it } from "vitest";
import { avatarText, avatarTint } from "./avatar";

describe("avatarText", () => {
  it("uses the last four digits of an account number", () => expect(avatarText("Asha Rao", "3477 3956 1377")).toBe("1377"));
  it("uses first and last initials", () => expect(avatarText("aleksandra wiśniewska kowalczyk")).toBe("AK"));
  it("handles one word and empty input", () => {
    expect(avatarText("Madonna")).toBe("M");
    expect(avatarText("  ")).toBe("?");
  });
});

describe("avatarTint", () => {
  it("is stable and within 1..6", () => {
    expect(avatarTint("112233445566")).toBe(avatarTint("112233445566"));
    for (const k of ["", "a", "Aditya", "998877665544"]) expect([1, 2, 3, 4, 5, 6]).toContain(avatarTint(k));
  });
});
