import { describe, expect, it } from "vitest";
import { cleanOtp, isCompleteOtp, toCells } from "./otp";

describe("otp", () => {
  it("cleanOtp strips non-digits and caps at 6", () => {
    expect(cleanOtp("12a-34")).toBe("1234");
    expect(cleanOtp("1234567890")).toBe("123456");
  });
  it("isCompleteOtp", () => {
    expect(isCompleteOtp("123456")).toBe(true);
    expect(isCompleteOtp("12345")).toBe(false);
    expect(isCompleteOtp("12345a")).toBe(false);
  });
  it("toCells is always 6 long", () => {
    expect(toCells("")).toHaveLength(6);
    expect(toCells("12")).toEqual(["1", "2", "", "", "", ""]);
  });
});
