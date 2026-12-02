import type { Payment, Transaction } from "./types";

/** One line of the statement: a transfer or a completed top-up, with what it did to the balance (in paise). */
export interface Entry {
  id: string;
  kind: "transfer" | "topup";
  ms: number;
  delta: number;
  tx?: Transaction;
  pay?: Payment;
}

export interface BalancedEntry extends Entry {
  /** The balance right after this line, in rupees. */
  after: number;
}

const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() || 0 : 0);

/**
 * What a transfer did to this account's balance, the same rule as the balance chart:
 * sent and completed or still held: money left; sent and failed or refunded: nothing; received and completed: money in; received and not completed: nothing yet.
 */
export function transferDelta(t: Transaction, me: string): number {
  const paise = Math.round(t.amount * 100);
  if (t.senderAccountNumber === me) return t.status === "FAILED" || t.status === "FLAGGED" ? 0 : -paise;
  return t.status === "COMPLETED" ? paise : 0;
}

/** Transfers and completed top-ups together, newest first. */
export function buildEntries(transactions: Transaction[], payments: Payment[], me: string): Entry[] {
  const out: Entry[] = transactions.map((t) => ({ id: t.id, kind: "transfer", ms: ms(t.createdAt), delta: transferDelta(t, me), tx: t }));
  for (const p of payments) if (p.status === "COMPLETED") out.push({ id: p.id, kind: "topup", ms: ms(p.createdAt), delta: Math.round(p.amount * 100), pay: p });
  return out.sort((a, b) => b.ms - a.ms);
}

/** Working back from today's balance, the balance after each line (newest first, in paise so floats cannot drift). */
export function withBalances(entries: Entry[], current: number): BalancedEntry[] {
  let paise = Math.round(current * 100);
  return entries.map((e) => {
    const after = paise / 100;
    paise -= e.delta;
    return { ...e, after };
  });
}
