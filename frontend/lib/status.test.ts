import { describe, expect, it } from "vitest";
import { PAYMENT_STATUS, TRANSACTION_STATUS, paymentStatus, transactionStatus, transactionSteps } from "./status";
import type { TransactionStatus } from "./types";

const txStatuses: TransactionStatus[] = ["PENDING", "PROCESSING", "PENDING_VERIFICATION", "COMPLETED", "FAILED", "FLAGGED"];
const nowCount = (s: TransactionStatus) => transactionSteps(s).filter((x) => x.state === "now").length;

describe("status", () => {
  it("has an entry for every status", () => {
    for (const s of txStatuses) expect(TRANSACTION_STATUS[s].label).toBeTruthy();
    for (const s of ["CREATED", "PENDING", "COMPLETED", "FAILED", "REFUNDED"]) expect(PAYMENT_STATUS[s as keyof typeof PAYMENT_STATUS].label).toBeTruthy();
  });
  it("falls back for unknown", () => {
    expect(transactionStatus("X").label).toBe("Unknown");
    expect(paymentStatus("X").label).toBe("Unknown");
  });
  it("steps", () => {
    expect(nowCount("PROCESSING")).toBe(1);
    expect(nowCount("PENDING_VERIFICATION")).toBe(1);
    expect(nowCount("COMPLETED")).toBe(0);
    expect(transactionSteps("FLAGGED", "why").some((x) => x.state === "stopped")).toBe(true);
  });
});
