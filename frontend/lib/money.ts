const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export const formatMoney = (n: number) => inr.format(n);

/** Rupees and paise as separate strings so the paise can be set smaller. */
export function splitMoney(n: number): { symbol: string; whole: string; paise: string } {
  const parts = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).formatToParts(n);
  const get = (t: string) => parts.filter((p) => p.type === t).map((p) => p.value).join("");
  const whole = parts.filter((p) => p.type === "integer" || p.type === "group").map((p) => p.value).join("");
  return { symbol: get("currency"), whole, paise: get("fraction") };
}

/** "12345.6" -> 12345.6; null when it is not a positive amount with at most two decimals. */
export function parseAmount(raw: string): number | null {
  const s = raw.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

/** 347739561377 -> "3477 3956 1377" */
export const groupAccount = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

export const isAccountNumber = (s: string) => /^\d{12}$/.test(s.replace(/\s/g, ""));

export const digitsOnly = (s: string) => s.replace(/\D/g, "");

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

/** The backend sends zone-less local date-times; `new Date` reads them as local time, which is right on one machine. */
export function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dateFmt.format(d);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${dateFmt.format(d)}, ${timeFmt.format(d)}`;
}
