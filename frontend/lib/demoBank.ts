import { ApiError } from "./api";
import type { Account, CreateAccountInput, Payment, PaymentOrder, Transaction, TransferInput } from "./types";

/**
 * A small bank that lives in the browser, used for the live preview where no backend is online. It follows the same rules
 * as the real one (money set aside first, a check, a code for unusual transfers, refunds) and answers with the same shapes,
 * so every page works unchanged. Time does the work: a transfer settles when it is read after its check has "finished".
 * shortcut: one browser, no sync between tabs' writes; fine for a preview, not for anything shared.
 */
export interface Store {
  get(): string | null;
  set(v: string): void;
  remove(): void;
}

export const CHECK_MS = 1500; // how long the "safety check" step takes
export const CODE_WINDOW_MS = 6 * 60_000; // a held transfer is cancelled after this
const PAY_MS = 1500; // a payment shows up this long after it is paid

interface Meta {
  t: number;
  verdict: "clean" | "hold";
  otp: string | null;
}
interface PayMeta {
  paidAt: number | null;
}
interface Db {
  accounts: Record<string, Account>;
  txs: Transaction[];
  meta: Record<string, Meta>;
  pays: Payment[];
  payMeta: Record<string, PayMeta>;
}

/** Two accounts to pay, so a first visitor has someone to send money to. */
export const SAMPLE_ACCOUNTS = [
  { accountNumber: "100200300401", accountHolderName: "Asha Rao" },
  { accountNumber: "100200300402", accountHolderName: "Rohan Mehta" },
];

const pad = (n: number) => String(n).padStart(2, "0");
/** The backend's zone-less local date-time. */
export const localStamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
const money = (n: number) => Math.round(n * 100) / 100;

function seed(now: number): Db {
  const accounts: Record<string, Account> = {};
  for (const s of SAMPLE_ACCOUNTS)
    accounts[s.accountNumber] = {
      id: uid(),
      ...s,
      email: `${s.accountHolderName.split(" ")[0].toLowerCase()}@example.com`,
      phone: "9800000000",
      accountType: "SAVINGS",
      status: "ACTIVE",
      balance: 25000,
      dailyInterestLimit: 100000,
      createdAt: localStamp(now),
    };
  return { accounts, txs: [], meta: {}, pays: [], payMeta: {} };
}

function load(store: Store, now: number): Db {
  try {
    const raw = store.get();
    if (raw) return JSON.parse(raw) as Db;
  } catch {}
  return seed(now);
}

const complete = (db: Db, t: Transaction, now: number) => {
  const r = db.accounts[t.receiverAccountNumber];
  if (r) r.balance = money(r.balance + t.amount);
  t.status = "COMPLETED";
  t.completedAt = localStamp(now);
};
const refund = (db: Db, t: Transaction, reason: string) => {
  const s = db.accounts[t.senderAccountNumber];
  if (s) s.balance = money(s.balance + t.amount);
  t.status = "FLAGGED";
  t.failureReason = reason;
};

/** Moves everything forward to `now`: checks finish, late codes cancel, paid orders credit. */
function settle(db: Db, now: number) {
  for (const t of db.txs) {
    const m = db.meta[t.id];
    if (!m) continue;
    if (t.status === "PROCESSING" && now - m.t >= CHECK_MS) {
      if (m.verdict === "clean") complete(db, t, m.t + CHECK_MS);
      else t.status = "PENDING_VERIFICATION";
    }
    if (t.status === "PENDING_VERIFICATION" && now - m.t > CODE_WINDOW_MS) {
      refund(db, t, "No code was entered in time");
      m.otp = null;
    }
  }
  for (const p of db.pays) {
    const m = db.payMeta[p.id];
    if (p.status === "PENDING" && m?.paidAt && now - m.paidAt >= PAY_MS) {
      const a = db.accounts[p.accountNumber];
      if (a) a.balance = money(a.balance + p.amount);
      p.status = "COMPLETED";
      p.razorpayPaymentId = `pay_demo_${p.id.slice(0, 8)}`;
    }
  }
}

/** Same three rules as the fraud check: busy minute, far above the sender's usual, most of the balance. */
export function looksUnusual(db: Pick<Db, "txs">, sender: string, amount: number, balanceBefore: number, now: number): boolean {
  const mine = db.txs.filter((t) => t.senderAccountNumber === sender);
  const lastMinute = mine.filter((t) => now - new Date(t.createdAt ?? 0).getTime() < 60_000).length;
  const avg = mine.length ? mine.reduce((a, t) => a + t.amount, 0) / mine.length : 0;
  return lastMinute >= 5 || (avg > 0 && amount > 5 * avg) || amount > 0.9 * balanceBefore;
}

export function createDemoBank(store: Store, clock: () => number = Date.now) {
  /** Read, move time forward, run `fn`, save. */
  const run = <T>(fn: (db: Db, now: number) => T): T => {
    const now = clock();
    const db = load(store, now);
    settle(db, now);
    const out = fn(db, now);
    try {
      store.set(JSON.stringify(db));
    } catch {}
    return out;
  };
  const need = (db: Db, n: string, status = 404) => {
    const a = db.accounts[n];
    if (!a) throw new ApiError(status, "not found");
    return a;
  };
  const tx = (db: Db, id: string) => {
    const t = db.txs.find((x) => x.id === id);
    if (!t) throw new ApiError(404, "not found");
    return t;
  };

  return {
    createAccount: async (b: CreateAccountInput): Promise<Account> =>
      run((db, now) => {
        if (!(b.initialDeposit > 0) || !b.accountHolderName?.trim()) throw new ApiError(400, "bad request");
        let n = digits(12);
        while (db.accounts[n]) n = digits(12);
        return (db.accounts[n] = {
          id: uid(),
          accountNumber: n,
          accountHolderName: b.accountHolderName.trim(),
          email: b.email,
          phone: b.phone,
          accountType: b.accountType,
          status: "ACTIVE",
          balance: money(b.initialDeposit),
          dailyInterestLimit: 100000,
          createdAt: localStamp(now),
        });
      }),

    getAccount: async (n: string): Promise<Account> => run((db) => ({ ...need(db, n) })),

    transfer: async (b: TransferInput): Promise<Transaction> =>
      run((db, now) => {
        const from = need(db, b.senderAccountNumber);
        need(db, b.receiverAccountNumber);
        if (!(b.amount > 0) || from.status !== "ACTIVE" || from.balance < b.amount || b.senderAccountNumber === b.receiverAccountNumber) throw new ApiError(400, "bad request");
        const hold = looksUnusual(db, b.senderAccountNumber, b.amount, from.balance, now);
        from.balance = money(from.balance - b.amount); // set aside first
        const t: Transaction = {
          id: uid(),
          senderAccountNumber: b.senderAccountNumber,
          receiverAccountNumber: b.receiverAccountNumber,
          amount: b.amount,
          type: "TRANSFER",
          status: "PROCESSING",
          description: b.description,
          failureReason: null,
          referenceNumber: uid(),
          createdAt: localStamp(now),
          completedAt: null,
        };
        db.txs.unshift(t);
        db.meta[t.id] = { t: now, verdict: hold ? "hold" : "clean", otp: hold ? digits(6) : null };
        return { ...t };
      }),

    getTransaction: async (id: string): Promise<Transaction> => run((db) => ({ ...tx(db, id) })),

    getTransactions: async (n: string): Promise<Transaction[]> =>
      run((db) => db.txs.filter((t) => t.senderAccountNumber === n || t.receiverAccountNumber === n).map((t) => ({ ...t }))),

    /** A wrong code does not error: it cancels the transfer, refunds the sender and blocks the account, like the real one. */
    verifyOtp: async (id: string, otp: string): Promise<Transaction> =>
      run((db, now) => {
        const t = tx(db, id);
        const m = db.meta[id];
        if (t.status !== "PENDING_VERIFICATION" || !m) return { ...t };
        if (m.otp === otp) complete(db, t, now);
        else {
          refund(db, t, "Wrong code");
          const s = db.accounts[t.senderAccountNumber];
          if (s) s.status = "BLOCKED";
        }
        m.otp = null;
        return { ...t };
      }),

    devOtp: async (id: string): Promise<string | null> => run((db) => db.meta[id]?.otp ?? null),

    createOrder: async (b: { accountNumber: string; amount: number; description: string }): Promise<PaymentOrder> =>
      run((db, now) => {
        need(db, b.accountNumber, 400);
        if (!(b.amount > 0)) throw new ApiError(400, "bad request");
        const p: Payment = {
          id: uid(),
          razorpayOrderId: `order_demo_${digits(8)}`,
          razorpayPaymentId: null,
          accountNumber: b.accountNumber,
          amount: b.amount,
          currency: "INR",
          status: "CREATED",
          description: b.description,
          failureReason: null,
          createdAt: localStamp(now),
        };
        db.pays.unshift(p);
        db.payMeta[p.id] = { paidAt: null };
        return { paymentId: p.id, razorpayOrderId: p.razorpayOrderId!, amount: p.amount, currency: "INR", status: "CREATED", razorpayKeyId: "demo" };
      }),

    /** Stands in for the payment window: the visitor "paid", the credit arrives a moment later. */
    payOrder: (orderId: string) =>
      run((db, now) => {
        const p = db.pays.find((x) => x.razorpayOrderId === orderId);
        if (p && p.status === "CREATED") {
          p.status = "PENDING";
          db.payMeta[p.id] = { paidAt: now };
        }
      }),

    getPayments: async (n: string): Promise<Payment[]> => run((db) => db.pays.filter((p) => p.accountNumber === n).map((p) => ({ ...p }))),

    reset: () => store.remove(),
  };
}

const browserStore: Store = {
  get: () => sessionStorage.getItem("passbook:demo:db"),
  set: (v) => sessionStorage.setItem("passbook:demo:db", v),
  remove: () => sessionStorage.removeItem("passbook:demo:db"),
};
/** Falls back to memory when the browser blocks storage (private windows), so the preview still works for the visit. */
let memory: string | null = null;
const safeStore: Store = {
  get: () => {
    try {
      return browserStore.get();
    } catch {
      return memory;
    }
  },
  set: (v) => {
    memory = v;
    try {
      browserStore.set(v);
    } catch {}
  },
  remove: () => {
    memory = null;
    try {
      browserStore.remove();
    } catch {}
  },
};

export const demoBank = createDemoBank(safeStore);
