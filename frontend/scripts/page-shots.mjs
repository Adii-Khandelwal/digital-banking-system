// Screenshots pages against stubbed API data, so no backend is needed.
// Usage: node scripts/page-shots.mjs <outDir> <demo|worst|empty|blocked> <path> [<path> ...]
// SIGNED_OUT=1 renders as a new visitor (no remembered account), which is what the start page shows.
// Needs the dev server on :3000. Writes <outDir>/<dataset>-<path>-<1440|390>-<light|dark>.png (full page) and prints overflow and console errors.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [out, dataset = "demo", ...paths] = process.argv.slice(2);
if (!out || paths.length === 0) {
  console.error("usage: node scripts/page-shots.mjs <outDir> <demo|worst|empty|blocked> <path>...");
  process.exit(1);
}
mkdirSync(out, { recursive: true });
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ME = "347739561377";
const long = "x".repeat(60);

const demoAccount = { id: "a1", accountNumber: ME, accountHolderName: "Aditya Khandelwal", email: "aditya@example.com", phone: "9876543210", accountType: "SAVINGS", status: "ACTIVE", balance: 12480.5, dailyInterestLimit: 100000, createdAt: "2026-12-01T10:00:00" };
const worstAccount = { ...demoAccount, accountHolderName: "Aleksandra Wiśniewska-Kowalczyk-Montgomery III", email: "bartholomew.fitzgerald@northwind-industries-holdings.example.com", balance: 99999999.99 };
const account = { demo: demoAccount, worst: worstAccount, empty: { ...demoAccount, balance: 0 }, blocked: { ...demoAccount, status: "BLOCKED" } }[dataset];

const tx = (id, status, over = {}) => ({ id, senderAccountNumber: ME, receiverAccountNumber: "112233445566", amount: 500, type: "TRANSFER", status, description: "Rent share", failureReason: null, referenceNumber: "ref-" + id, createdAt: "2026-12-01T18:20:00", completedAt: status === "COMPLETED" ? "2026-12-01T18:20:02" : null, ...over });
const pad2 = (n) => String(n).padStart(2, "0");
const ago = (sec) => { const d = new Date(Date.now() - sec * 1000); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; };
const demoTx = [
  tx("t-completed", "COMPLETED"),
  tx("t-received", "COMPLETED", { senderAccountNumber: "998877665544", receiverAccountNumber: ME, amount: 2500, description: "", createdAt: "2026-11-30T09:05:00" }),
  tx("t-verify", "PENDING_VERIFICATION", { amount: 11000, description: "Laptop", createdAt: ago(75) }),
  tx("t-processing", "PROCESSING", { amount: 75, description: "Lunch", createdAt: ago(28) }),
  tx("t-flagged", "FLAGGED", { amount: 900, description: "Test", failureReason: "Wrong OTP entered - transfer cancelled, account blocked", createdAt: "2026-11-28T14:00:00" }),
];
const worstTx = Array.from({ length: 1000 }, (_, i) => tx("w" + i, ["COMPLETED", "PENDING_VERIFICATION", "FLAGGED", "PROCESSING"][i % 4], { amount: i % 2 ? 99999999.99 : 1, description: i === 0 ? `A very long note ${long} ${long} that goes on and on for two hundred characters of real text people do write` : i % 5 === 0 ? "" : "Note " + i }));
const txs = { demo: demoTx, worst: worstTx, empty: [], blocked: demoTx }[dataset];
const byId = Object.fromEntries([...demoTx, ...worstTx.slice(0, 4)].map((t) => [t.id, t]));
const payments = dataset === "empty" ? [] : [
  { id: "p1", razorpayOrderId: "order_1", razorpayPaymentId: "pay_1", accountNumber: ME, amount: 1000, currency: "INR", status: "COMPLETED", description: "Added money", failureReason: null, createdAt: "2026-12-01T10:05:00" },
  { id: "p2", razorpayOrderId: "order_2", razorpayPaymentId: null, accountNumber: ME, amount: 250, currency: "INR", status: "CREATED", description: "Added money", failureReason: null, createdAt: "2026-11-30T10:05:00" },
];

const browser = await chromium.launch();
const problems = [];
for (const [w, h] of [[1440, 900], [390, 844]]) {
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
    await ctx.addInitScript(([t, me, signed]) => {
      localStorage.setItem("passbook:theme", t);
      if (signed) localStorage.setItem("passbook:account", me);
    }, [theme, ME, process.env.SIGNED_OUT !== "1"]);
    const page = await ctx.newPage();
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && problems.push(`console: ${m.text().slice(0, 120)}`));
    await page.route("**/status/health", (r) => r.fulfill({ json: { checkedAt: new Date().toISOString(), services: ["API gateway", "Account service", "Transaction service", "Payment service", "Notification service", "Fraud detection service"].map((name, i) => ({ name, up: dataset !== "worst" || i !== 4 })) } }));
    await page.route("**/api/**", (r) => {
      const u = new URL(r.request().url()).pathname;
      const m = r.request().method();
      if (m === "POST" && u.endsWith("/transactions")) return r.fulfill({ status: 201, json: byId["t-processing"] });
      if (m === "POST" && u.endsWith("/verify")) return r.fulfill({ json: byId["t-completed"] });
      if (m === "POST" && u.endsWith("/accounts")) return r.fulfill({ status: 201, json: account });
      if (m === "POST" && u.endsWith("/create-order")) return r.fulfill({ status: 201, json: { paymentId: "p3", razorpayOrderId: "order_3", amount: 100, currency: "INR", status: "CREATED", razorpayKeyId: "rzp_test_stub" } });
      if (u.includes("/transactions/account/")) return r.fulfill({ json: txs });
      const t = u.match(/\/transactions\/([^/]+)$/);
      if (t) return r.fulfill(byId[t[1]] ? { json: byId[t[1]] } : { status: 404, json: {} });
      if (u.includes("/payments/account/")) return r.fulfill({ json: payments });
      if (u.includes("/accounts/")) return r.fulfill({ json: account });
      r.fulfill({ status: 404, json: {} });
    });
    for (const p of paths) {
      await page.goto(BASE + p, { waitUntil: "networkidle" });
      await page.waitForTimeout(400);
      const name = `${process.env.SIGNED_OUT === "1" ? "out-" : ""}${dataset}-${p.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}-${w}-${theme}.png`;
      await page.screenshot({ path: `${out}/${name}`, fullPage: true });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) problems.push(`overflow ${over}px: ${p} ${w} ${theme} ${dataset}`);
    }
    await ctx.close();
  }
}
await browser.close();
console.log(problems.length ? problems.join("\n") : "no overflow, no console errors");
