import type { Payment, Transaction } from "./types";

export interface BalancePoint {
  at: string;
  balance: number;
}

/**
 * Rebuilds the balance over time from today's balance, working backwards (in paise, so floats cannot drift).
 * What each item did to the balance:
 *  - money received, completed: adds the amount; received but not completed: nothing yet.
 *  - money sent, completed or still held (waiting, processing, waiting for a code): subtracts the amount, as it has left.
 *  - money sent, failed or cancelled: the amount was handed back, so it nets to nothing and is left out.
 *  - top-ups: add the amount only when completed; created, failed or refunded ones net to nothing.
 * Each item moves the balance at its own creation time. The opening balance is today's balance minus the net of all items.
 * Returns [] when nothing moved. Otherwise: an opening point, one point after each item, and a closing point at `now`.
 */
export function balanceHistory(current: number, me: string, transactions: Transaction[], payments: Payment[], now: Date = new Date(), since?: string | null): BalancePoint[] {
  const events: { ms: number; at: string; delta: number }[] = [];
  for (const t of transactions) {
    const ms = t.createdAt ? new Date(t.createdAt).getTime() : NaN;
    if (Number.isNaN(ms) || !t.createdAt) continue;
    const paise = Math.round(t.amount * 100);
    let delta = 0;
    if (t.senderAccountNumber === me) delta = t.status === "FAILED" || t.status === "FLAGGED" ? 0 : -paise;
    else if (t.status === "COMPLETED") delta = paise;
    if (delta) events.push({ ms, at: t.createdAt, delta });
  }
  for (const p of payments) {
    const ms = p.createdAt ? new Date(p.createdAt).getTime() : NaN;
    if (Number.isNaN(ms) || !p.createdAt || p.status !== "COMPLETED") continue;
    events.push({ ms, at: p.createdAt, delta: Math.round(p.amount * 100) });
  }
  if (events.length === 0) return [];
  events.sort((a, b) => a.ms - b.ms);

  let paise = Math.round(current * 100) - events.reduce((s, e) => s + e.delta, 0);
  const openMs = since ? new Date(since).getTime() : NaN;
  const open = !Number.isNaN(openMs) && openMs < events[0].ms ? (since as string) : events[0].at;
  const out: BalancePoint[] = [{ at: open, balance: paise / 100 }];
  for (const e of events) {
    paise += e.delta;
    out.push({ at: e.at, balance: paise / 100 });
  }
  if (now.getTime() > events[events.length - 1].ms) out.push({ at: toLocal(now), balance: current });
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Zone-less local date-time, the same shape the services send. */
const toLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
