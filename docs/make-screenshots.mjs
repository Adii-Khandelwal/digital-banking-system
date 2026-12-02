// Takes the screenshots used in README.md against stubbed, fictional data (no backend needed).
// Needs the frontend dev server on :3000.   Run: node docs/make-screenshots.mjs
import { chromium } from "../frontend/node_modules/playwright/index.mjs";

const OUT = new URL("./assets/", import.meta.url).pathname;
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ME = "482173905516";
const OTHER = "719204386051";

const account = { id: "a1", accountNumber: ME, accountHolderName: "Meera Iyer", email: "meera@example.com", phone: "9820012345", accountType: "SAVINGS", status: "ACTIVE", balance: 48250.5, dailyInterestLimit: 100000, createdAt: "2026-09-12T10:00:00" };
const tx = (id, status, over = {}) => ({ id, senderAccountNumber: ME, receiverAccountNumber: OTHER, amount: 500, type: "TRANSFER", status, description: "", failureReason: null, referenceNumber: "ref-" + id, createdAt: "2026-12-01T18:20:00", completedAt: status === "COMPLETED" ? "2026-12-01T18:20:02" : null, ...over });
const inc = (id, from, amount, note, at) => tx(id, "COMPLETED", { senderAccountNumber: from, receiverAccountNumber: ME, amount, description: note, createdAt: at, completedAt: at });
const txs = [
  tx("t-verify", "PENDING_VERIFICATION", { amount: 24500, description: "Laptop", receiverAccountNumber: "556677889900", createdAt: "2026-12-01T20:40:00" }),
  tx("t1", "COMPLETED", { amount: 18000, description: "Rent", createdAt: "2026-12-01T09:05:00", completedAt: "2026-12-01T09:05:02" }),
  tx("t2", "COMPLETED", { amount: 2350, description: "Groceries share", receiverAccountNumber: "334455667788", createdAt: "2026-11-29T19:10:00", completedAt: "2026-11-29T19:10:02" }),
  inc("t3", "998877665544", 52000, "November salary", "2026-11-28T10:00:00"),
  tx("t4", "FLAGGED", { amount: 900, description: "Test", failureReason: "Cancelled", createdAt: "2026-11-26T14:00:00" }),
  tx("t5", "COMPLETED", { amount: 4200, description: "Electricity", receiverAccountNumber: "223344556677", createdAt: "2026-11-24T11:30:00", completedAt: "2026-11-24T11:30:02" }),
  inc("t6", OTHER, 1500, "Dinner", "2026-11-18T21:15:00"),
  tx("t7", "COMPLETED", { amount: 6000, description: "Trip deposit", receiverAccountNumber: "445566778899", createdAt: "2026-11-09T16:45:00", completedAt: "2026-11-09T16:45:02" }),
  inc("t8", "998877665544", 52000, "October salary", "2026-10-28T10:00:00"),
  tx("t9", "COMPLETED", { amount: 18000, description: "Rent", createdAt: "2026-11-01T09:05:00", completedAt: "2026-11-01T09:05:02" }),
];
// The held transfer is a minute old, so its countdown is mid-way in the screenshot.
const pad = (n) => String(n).padStart(2, "0");
const d0 = new Date(Date.now() - 60_000);
txs[0].createdAt = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}T${pad(d0.getHours())}:${pad(d0.getMinutes())}:${pad(d0.getSeconds())}`;
const byId = Object.fromEntries(txs.map((t) => [t.id, t]));
const payments = [{ id: "p1", razorpayOrderId: "order_1", razorpayPaymentId: "pay_1", accountNumber: ME, amount: 5000, currency: "INR", status: "COMPLETED", description: "Added money", failureReason: null, createdAt: "2026-11-20T10:05:00" }];

async function shot({ name, path, width = 1440, height = 900, theme = "light", scale = 1, signedIn = true, act, full = false }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: theme });
  await ctx.addInitScript(([t, me, on]) => {
    localStorage.setItem("passbook:theme", t);
    if (on) localStorage.setItem("passbook:account", me); else localStorage.removeItem("passbook:account");
  }, [theme, ME, signedIn]);
  const page = await ctx.newPage();
  await page.route("**/api/**", (r) => {
    const u = new URL(r.request().url()).pathname;
    if (u.includes("/transactions/account/")) return r.fulfill({ json: txs });
    const m = u.match(/\/transactions\/([^/]+)$/);
    if (m) return r.fulfill(byId[m[1]] ? { json: byId[m[1]] } : { status: 404, json: {} });
    if (u.includes("/payments/account/")) return r.fulfill({ json: payments });
    if (u.includes("/accounts/")) return r.fulfill({ json: account });
    r.fulfill({ status: 404, json: {} });
  });
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  if (act) await act(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + name + ".png", fullPage: full });
  await ctx.close();
  console.log("wrote", name);
}

const browser = await chromium.launch();
await shot({ name: "account-light", path: "/account", theme: "light" });
await shot({ name: "account-dark", path: "/account", theme: "dark" });
await shot({ name: "start", path: "/", signedIn: false, width: 1280, height: 800 });
await shot({
  name: "send", path: "/send", width: 1100, height: 760,
  act: async (p) => { await p.getByLabel(/account number/i).first().fill(OTHER); await p.getByLabel(/^amount/i).first().fill("2,500"); },
});
await shot({ name: "transfer-code", path: "/transactions/t-verify", width: 1100, height: 760 });
await shot({ name: "statement", path: "/transactions", width: 1100, height: 760 });
await shot({ name: "phone-account", path: "/account", width: 390, height: 844, scale: 2 });
await shot({ name: "phone-transfer", path: "/transactions/t1", width: 390, height: 844, scale: 2, theme: "dark" });
await shot({ name: "phone-send", path: `/send?to=${OTHER}`, width: 390, height: 844, scale: 2 });
await browser.close();
