import { describe, expect, it } from "vitest";
import { clock, headline, nextLine } from "./transferCopy";
import type { TransactionStatus } from "./types";

const all: TransactionStatus[] = ["PENDING", "PROCESSING", "PENDING_VERIFICATION", "COMPLETED", "FAILED", "FLAGGED"];

describe("transferCopy", () => {
  it("has a headline and a next line for every status, for both readers", () => {
    for (const s of all)
      for (const mine of [true, false]) {
        expect(headline(s, mine).length).toBeGreaterThan(5);
        expect(nextLine(s, mine).length).toBeGreaterThan(5);
      }
  });
  it("keeps jargon out of the words", () => {
    const text = all.flatMap((s) => [headline(s, true), nextLine(s, true), headline(s, false), nextLine(s, false)]).join(" ");
    expect(text).not.toMatch(/saga|idempotent|kafka|webhook|service|OTP/i);
  });
  it("formats a countdown", () => {
    expect(clock(90)).toBe("1:30");
    expect(clock(5)).toBe("0:05");
    expect(clock(-3)).toBe("0:00");
    expect(clock(4.2)).toBe("0:05");
  });
});
