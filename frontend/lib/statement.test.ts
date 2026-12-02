import { describe, expect, it } from "vitest";
import { buildEntries, transferDelta, withBalances } from "./statement";
import type { Payment, Transaction } from "./types";

const ME = "111111111111";
const tx = (id: string, status: Transaction["status"], over: Partial<Transaction> = {}): Transaction =>
  ({ id, senderAccountNumber: ME, receiverAccountNumber: "222222222222", amount: 500, type: "TRANSFER", status, description: "", failureReason: null, referenceNumber: id, createdAt: "2026-12-01T10:00:00", completedAt: null, ...over }) as Transaction;
const pay = (id: string, status: Payment["status"], amount: number, createdAt: string): Payment => ({ id, status, amount, createdAt }) as Payment;

describe("statement", () => {
  it("held and completed sends took the money; failed and refunded ones did not", () => {
    expect(transferDelta(tx("a", "COMPLETED"), ME)).toBe(-50000);
    expect(transferDelta(tx("a", "PROCESSING"), ME)).toBe(-50000);
    expect(transferDelta(tx("a", "FLAGGED"), ME)).toBe(0);
    expect(transferDelta(tx("a", "FAILED"), ME)).toBe(0);
  });
  it("money received counts only once completed", () => {
    const r = { senderAccountNumber: "222222222222", receiverAccountNumber: ME };
    expect(transferDelta(tx("a", "COMPLETED", r), ME)).toBe(50000);
    expect(transferDelta(tx("a", "PENDING_VERIFICATION", r), ME)).toBe(0);
  });
  it("lists only completed top-ups, newest first", () => {
    const e = buildEntries([tx("t1", "COMPLETED", { createdAt: "2026-12-01T10:00:00" })], [pay("p1", "COMPLETED", 1000, "2026-11-30T10:00:00"), pay("p2", "CREATED", 250, "2026-12-02T10:00:00")], ME);
    expect(e.map((x) => x.id)).toEqual(["t1", "p1"]);
  });
  it("works the running balance back from today", () => {
    // opened with 1000 (top-up), sent 500 (completed): balance is 500 now.
    const e = buildEntries([tx("t1", "COMPLETED", { createdAt: "2026-12-01T10:00:00" })], [pay("p1", "COMPLETED", 1000, "2026-11-30T10:00:00")], ME);
    const b = withBalances(e, 500);
    expect(b.map((x) => [x.id, x.after])).toEqual([["t1", 500], ["p1", 1000]]);
  });
});
