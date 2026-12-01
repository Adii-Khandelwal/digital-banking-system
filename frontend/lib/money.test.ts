import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatMoney, groupAccount, isAccountNumber, parseAmount, splitMoney } from "./money";

describe("money", () => {
  it("formats INR with Indian grouping", () => {
    expect(formatMoney(100000)).toMatch(/₹\s?1,00,000\.00/);
  });
  it("splits money", () => {
    expect(splitMoney(100000)).toEqual({ symbol: "₹", whole: "1,00,000", paise: "00" });
    expect(splitMoney(5.5).paise).toBe("50");
  });
  it("parseAmount accepts valid", () => {
    expect(parseAmount("12.5")).toBe(12.5);
    expect(parseAmount("1,000")).toBe(1000);
  });
  it.each(["", "0", "-1", "1.234", "abc"])("parseAmount rejects %j", (s) => {
    expect(parseAmount(s)).toBeNull();
  });
  it("groups and validates account numbers", () => {
    expect(groupAccount("347739561377")).toBe("3477 3956 1377");
    expect(isAccountNumber("347739561377")).toBe(true);
    expect(isAccountNumber("3477 3956 1377")).toBe(true);
    expect(isAccountNumber("1234")).toBe(false);
    expect(isAccountNumber("34773956137a")).toBe(false);
  });
  it("formatDate handles null/invalid", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("nope")).toBe("");
    expect(formatDateTime(null)).toBe("");
    expect(formatDate("2024-03-05T10:00:00")).toContain("2024");
  });
});
