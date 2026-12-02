// Backend-less UI audit. Usage: DATA=demo|worst|worst0|worst1|all node scripts/ui-audit.mjs  (default all). Dev server must be on :3000 (BASE overrides).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3000";
const ME = "123456789012", OTHER = "210987654321";
const STATUSES = ["COMPLETED", "PROCESSING", "PENDING_VERIFICATION", "FLAGGED"];
const LONG_TOKEN = "X".repeat(60);
const NOTE = `Rent ${LONG_TOKEN} ` + "lorem ipsum dolor sit amet ".repeat(6);
const iso = (i) => new Date(Date.UTC(2025, 0, 1) + i * 3600e3).toISOString().slice(0, 19);

const tx = (id, status, i, o = {}) => ({
  id, senderAccountNumber: i % 2 ? ME : OTHER, receiverAccountNumber: i % 2 ? OTHER : ME, amount: 100 + i, type: "TRANSFER", status,
  description: `Payment ${i}`, failureReason: status === "FAILED" ? "Insufficient funds" : null, referenceNumber: `REF${100000 + i}`,
  createdAt: iso(i), completedAt: status === "COMPLETED" ? iso(i) : null, ...o,
});
const acct = (o = {}) => ({ id: "a1", accountNumber: ME, accountHolderName: "Asha Rao", email: "asha@example.com", phone: "+91 98765 43210", accountType: "SAVINGS", status: "ACTIVE", balance: 12345.67, dailyInterestLimit: 5000, createdAt: iso(0), ...o });
const pay = (i, status) => ({ id: `p${i}`, razorpayOrderId: `order_${i}`, razorpayPaymentId: `pay_${i}`, accountNumber: ME, amount: 500 * i, currency: "INR", status, description: "Top up", failureReason: null, createdAt: iso(i) });

const worstTx = (n) => {
  const base = STATUSES.map((s, i) => tx(`tx-${s}`, s, i, i === 0 ? { description: NOTE, amount: 99999999.99 } : { description: NOTE }));
  const rows = [...base];
  const all = ["COMPLETED", "FAILED", "PENDING", ...STATUSES];
  for (let i = base.length; i < n; i++) rows.push(tx(`tx-${i}`, all[i % all.length], i, { description: i % 3 ? NOTE : null }));
  return rows.slice(0, n);
};
const SETS = {
  demo: { account: acct(), txs: ["COMPLETED", "PROCESSING", "PENDING_VERIFICATION", "FAILED", "FLAGGED"].map((s, i) => tx(`tx-${s}`, s, i)), payments: [pay(1, "COMPLETED"), pay(2, "FAILED")], ids: ["COMPLETED", "PENDING_VERIFICATION"] },
  worst: { account: acct({ accountHolderName: "Aleksandra Wiśniewska-Kowalczyk-Montgomery III", email: "a".repeat(30) + "." + "b".repeat(20) + "@" + "c".repeat(8) + ".org", balance: 99999999.99 }), txs: worstTx(1000), payments: [pay(1, "COMPLETED"), pay(2, "FAILED")], ids: STATUSES },
  worst0: { account: acct({ accountHolderName: "Aleksandra Wiśniewska-Kowalczyk-Montgomery III", balance: 99999999.99 }), txs: [], payments: [], ids: [] },
  worst1: { account: acct({ accountHolderName: "Aleksandra Wiśniewska-Kowalczyk-Montgomery III", balance: 99999999.99 }), txs: worstTx(1).map((t) => ({ ...t, id: "tx-COMPLETED" })), payments: [pay(1, "COMPLETED")], ids: ["COMPLETED"] },
  blocked: { account: acct({ accountHolderName: "Aleksandra Wiśniewska-Kowalczyk-Montgomery III", status: "BLOCKED", balance: 99999999.99 }), txs: worstTx(5), payments: [], ids: [], only: ["/account", "/send"] },
};
const want = process.env.DATA ?? "all";
const names = want === "all" ? Object.keys(SETS) : want === "worst" ? ["worst", "worst0", "worst1", "blocked"] : [want];

const VPS = [[1440, 900], [390, 844]];
const THEMES = ["light", "dark"];

async function stub(ctx, set) {
  await ctx.route("**/api/**", (route) => {
    const u = new URL(route.request().url()).pathname;
    const json = (b, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(b) });
    let m;
    if (route.request().method() === "POST") return json(set.txs[0] ?? {}, 200);
    if ((m = u.match(/\/transactions\/account\//))) return json(set.txs);
    if (u.endsWith("/dev-otp")) return route.fulfill({ status: 200, contentType: "application/json", body: '"123456"' });
    if ((m = u.match(/\/transactions\/([^/]+)$/))) { const t = set.txs.find((x) => x.id === decodeURIComponent(m[1])); return t ? json(t) : json({}, 404); }
    if (u.includes("/payments/account/")) return json(set.payments);
    if (u.match(/\/accounts\/[^/]+$/)) return json(set.account);
    return json({}, 404);
  });
  await ctx.route("**/status/health", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ checkedAt: new Date().toISOString(), services: [["API gateway", 8080, true], ["Account service", 8081, true], ["Transaction service", 8082, false], ["Payment service", 8083, true], ["Notification service", 8084, true], ["Fraud detection service", 8085, true]].map(([name, port, up]) => ({ name, port, up })) }) }));
}

// Runs in page context; returns problems found.
const CHECKS = (narrow) => {
  const out = [];
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const desc = (e) => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "") + ` "${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 30)}"`;
  const sw = document.documentElement.scrollWidth;
  if (sw > innerWidth) {
    const culprits = [...document.querySelectorAll("body *")].filter((e) => vis(e) && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map(desc);
    out.push(`h-overflow ${sw}>${innerWidth} e.g. ${culprits.join(" | ")}`);
  }
  if (narrow) {
    const small = [...document.querySelectorAll("button, a[href], input, select, textarea, [role=button]")].filter((e) => vis(e) && !e.closest(".sr-only") && e.type !== "hidden" && e.getBoundingClientRect().height < 44);
    const seen = new Set();
    for (const e of small) { const d = desc(e) + ` h=${Math.round(e.getBoundingClientRect().height)}`; if (!seen.has(d) && seen.size < 6) { seen.add(d); } }
    if (small.length) out.push(`tap<44 x${small.length}: ${[...seen].join(" | ")}`);
  }
  const clipped = [...document.querySelectorAll("body *")].filter((e) => {
    if (!vis(e) || e.scrollWidth <= e.clientWidth + 4 || e.clientWidth === 0 || e.closest(".sr-only") || !e.textContent.trim()) return false;
    const s = getComputedStyle(e);
    if (["inline"].includes(s.display) || s.overflowX === "auto" || s.overflowX === "scroll") return false;
    // Decoration (the engraved line pattern, aria-hidden) is meant to bleed past its card: only real content counts.
    const edge = e.getBoundingClientRect().right + 4;
    const real = [...e.querySelectorAll("*")].filter((c) => !c.closest('[aria-hidden="true"]') && vis(c));
    return real.some((c) => c.getBoundingClientRect().right > edge);
  });
  if (clipped.length) out.push(`clipped x${clipped.length}: ${clipped.slice(0, 4).map((e) => desc(e) + ` sw=${e.scrollWidth}/cw=${e.clientWidth}`).join(" | ")}`);
  const leaf = [...document.querySelectorAll("main *")].filter((e) => vis(e) && !e.children.length);
  const count = {};
  for (const e of leaf) {
    const t = e.textContent.trim().replace(/\s+/g, " ");
    const isCount = /\b\d[\d,]*\s*(of\s*[\d,]+\s*)?(transactions?|results?|shown|payments?|matches)\b/i.test(t);
    const isStatus = /^(Completed|Processing|Pending verification|Pending|Flagged|Failed|Blocked|Active|Needs attention)$/i.test(t) && !e.closest("ul.ledger, .tabs, .filter, [role=tablist]");
    if ((isCount || isStatus) && t.length < 60) (count[t] ||= []).push(e);
  }
  for (const [t, es] of Object.entries(count)) if (es.length > 1) out.push(`duplicate text "${t}" x${es.length}`);
  return out;
};

mkdirSync("shots", { recursive: true });
const browser = await chromium.launch();
const failures = [];
for (const name of names) {
  const set = SETS[name];
  const pages = [["home", "/"], ["account", "/account"], ["send", "/send"], ["add-money", "/add-money"], ["transactions", "/transactions"], ...set.ids.map((s) => [`tx-${s}`, `/transactions/tx-${s}`]), ["status", "/status"], ["terms", "/terms"], ["privacy", "/privacy"], ["design", "/design"], ["offline", "/offline"], ["not-found", "/no-such-page"]]
    .filter(([, p]) => !set.only || set.only.includes(p));
  for (const [w, h] of VPS) for (const theme of THEMES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(([n, t]) => { try { localStorage.setItem("passbook:account", n); localStorage.setItem("passbook:theme", t); } catch {} }, [ME, theme]);
    await stub(ctx, set);
    for (const [label, path] of pages) {
      const page = await ctx.newPage();
      const errs = [];
      page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 120)));
      page.on("pageerror", (e) => errs.push("pageerror " + e.message.slice(0, 120)));
      const tag = `${path} ${w}x${h}/${theme}/${name}`;
      try {
        await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 30000 });
        await page.waitForTimeout(700);
        await page.screenshot({ path: `shots/${name}-${label}-${w}-${theme}.png`, fullPage: true });
        for (const p of await page.evaluate(CHECKS, w < 500)) failures.push(`${tag}: ${p}`);
        // The send review step and the wrong-code state are screens of their own: drive to them and check them too.
        if (path === "/send" && (await page.getByLabel("Amount", { exact: true }).count())) {
          await page.getByLabel("Amount", { exact: true }).fill("500");
          await page.getByLabel(/Account number of the person/).fill(OTHER);
          await page.getByRole("button", { name: /^Review/ }).click();
          await page.waitForTimeout(400);
          await page.screenshot({ path: `shots/${name}-send-review-${w}-${theme}.png`, fullPage: true });
          for (const p of await page.evaluate(CHECKS, w < 500)) failures.push(`${tag} (review): ${p}`);
        }
        // 404 from stubbed API on unknown routes is expected noise; real errors only.
        for (const e of errs.filter((e) => !/Failed to load resource/.test(e))) failures.push(`${tag}: console ${e}`);
      } catch (e) { failures.push(`${tag}: run error ${e.message.slice(0, 100)}`); }
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
console.log(failures.length ? `FAILURES (${failures.length})\n` + failures.join("\n") : "No failures");
