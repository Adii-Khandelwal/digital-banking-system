import { describe, expect, it } from "vitest";
import { balanceHistory } from "./balanceHistory";
import type { Payment, Transaction } from "./types";

const ME = "111111111111";
const NOW = new Date("2026-12-02T12:00:00");
const tx = (over: Partial<Transaction>): Transaction => ({ id: "t", senderAccountNumber: ME, receiverAccountNumber: "222222222222", amount: 100, type: "TRANSFER", status: "COMPLETED", description: null, failureReason: null, referenceNumber: null, createdAt: "2026-12-01T10:00:00", completedAt: null, ...over });
const pay = (over: Partial<Payment>): Payment => ({ id: "p", razorpayOrderId: null, razorpayPaymentId: null, accountNumber: ME, amount: 50, currency: "INR", status: "COMPLETED", description: null, failureReason: null, createdAt: "2026-12-01T09:00:00", ...over });

describe("balanceHistory", () => {
  it("is empty when nothing moved", () => {
    expect(balanceHistory(500, ME, [], [], NOW)).toEqual([]);
  });

  it("works backwards from one sent item", () => {
    const pts = balanceHistory(400, ME, [tx({})], [], NOW);
    expect(pts.map((p) => p.balance)).toEqual([500, 400, 400]);
  });

  it("adds received money and completed top-ups, ignores unfinished ones", () => {
    const pts = balanceHistory(
      1000,
      ME,
      [tx({ senderAccountNumber: "222222222222", receiverAccountNumber: ME, amount: 200, createdAt: "2026-12-01T11:00:00" }), tx({ senderAccountNumber: "222222222222", receiverAccountNumber: ME, status: "PENDING", createdAt: "2026-12-01T12:00:00" })],
      [pay({}), pay({ status: "CREATED", createdAt: "2026-12-01T08:00:00" })],
      NOW,
    );
    expect(pts.map((p) => p.balance)).toEqual([750, 800, 1000, 1000]);
  });

  it("nets refunded transfers to nothing but keeps held ones out of the balance", () => {
    const pts = balanceHistory(900, ME, [tx({ status: "FLAGGED", amount: 300 }), tx({ status: "PENDING_VERIFICATION", amount: 100, createdAt: "2026-12-01T11:00:00" })], [], NOW);
    expect(pts.map((p) => p.balance)).toEqual([1000, 900, 900]);
  });

  it("handles 1,000 items and ends at the current balance", () => {
    const rows = Array.from({ length: 1000 }, (_, i) => tx({ id: "t" + i, amount: 0.1, createdAt: new Date(Date.UTC(2026, 0, 1) + i * 6e4).toISOString().slice(0, 19) }));
    const pts = balanceHistory(10, ME, rows, [], NOW);
    expect(pts).toHaveLength(1002);
    expect(pts[0].balance).toBe(110);
    expect(pts[1000].balance).toBe(10);
    expect(pts[1001].balance).toBe(10);
  });

  it("opens at the account's start when that is earlier", () => {
    const pts = balanceHistory(400, ME, [tx({})], [], NOW, "2026-11-01T00:00:00");
    expect(pts[0].at).toBe("2026-11-01T00:00:00");
  });
});
