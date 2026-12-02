import { demoBank } from "./demoBank";
import { isDemo } from "./demoMode";
import type { Account, CreateAccountInput, Payment, PaymentOrder, Transaction, TransferInput } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Plain-language text for a failed call. `context` wins over the generic text for that status. */
export function describeError(e: unknown, context: Partial<Record<number, string>> = {}): string {
  if (!(e instanceof ApiError)) return "We cannot connect right now. Check your internet connection and try again in a moment.";
  if (context[e.status]) return context[e.status]!;
  if (e.status === 429) return "Too many requests in a short time. Wait a few seconds and try again.";
  if (e.status === 404) return "That could not be found.";
  if (e.status === 400) return "Some details were not accepted. Check them and try again.";
  if (e.status === 409) return "That cannot be done right now.";
  if (e.status >= 500) return "Something went wrong on our side. Try again in a moment.";
  return "The request failed.";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...init?.headers }, cache: "no-store" });
  } catch {
    throw new ApiError(0, "network");
  }
  if (!res.ok) throw new ApiError(res.status, res.statusText);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

const enc = encodeURIComponent;

const real = {
  createAccount: (b: CreateAccountInput) => request<Account>("/api/v1/accounts", { method: "POST", body: JSON.stringify(b) }),
  getAccount: (n: string) => request<Account>(`/api/v1/accounts/${enc(n)}`),
  transfer: (b: TransferInput) => request<Transaction>("/api/v1/transactions", { method: "POST", body: JSON.stringify(b) }),
  getTransaction: (id: string) => request<Transaction>(`/api/v1/transactions/${enc(id)}`),
  getTransactions: (n: string) => request<Transaction[]>(`/api/v1/transactions/account/${enc(n)}`),
  verifyOtp: (id: string, otp: string) => request<Transaction>(`/api/v1/transactions/${enc(id)}/verify?otp=${enc(otp)}`, { method: "POST" }),
  devOtp: async (id: string): Promise<string | null> => {
    // plain text, and a code can start with 0: never parse it as JSON
    try {
      const res = await fetch(`/api/v1/transactions/${enc(id)}/dev-otp`, { cache: "no-store" });
      return res.ok ? (await res.text()).trim() : null;
    } catch {
      return null;
    }
  },
  createOrder: (b: { accountNumber: string; amount: number; description: string }) =>
    request<PaymentOrder>("/api/v1/payments/create-order", { method: "POST", body: JSON.stringify(b) }),
  getPayments: (n: string) => request<Payment[]>(`/api/v1/payments/account/${enc(n)}`),
};

/** In the live preview there is no backend, so every call is answered by the bank that lives in the browser. */
export const api: typeof real = new Proxy(real, {
  get: (target, key: keyof typeof real) => (isDemo() ? demoBank[key as keyof typeof demoBank] : target[key]),
}) as typeof real;
