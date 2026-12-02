// Records docs/assets/demo.gif against the REAL running stack (gateway :8080, frontend :3000, redis container "redis").
// Run: node docs/make-demo.mjs   (needs: docker compose up, the six services, `npm run dev`, python3 with Pillow)
import { chromium } from "../frontend/node_modules/playwright/index.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const API = process.env.API_URL ?? "http://localhost:8080/api/v1";
const FRAMES = process.env.FRAMES_DIR ?? "/tmp/passbook-demo-frames";
const OUT = new URL("./assets/demo.gif", import.meta.url).pathname;
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

// A second account to pay, created through the API (practice data, fictional person).
const rnd = Date.now().toString().slice(-6);
const other = await (await fetch(`${API}/accounts`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ accountHolderName: "Rohan Mehta", email: `rohan${rnd}@example.com`, phone: "9810055555", accountType: "SAVINGS", initialDeposit: 5000 }),
})).json();
console.log("receiver", other.accountNumber);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1100, height: 720 }, colorScheme: "light" });
await ctx.addInitScript(() => {
  localStorage.setItem("passbook:theme", "light");
  // hide the Next dev-mode issue badge so it is not in the recording
  document.addEventListener("DOMContentLoaded", () => {
    const st = document.createElement("style");
    st.textContent = "nextjs-portal{display:none!important}";
    document.head.appendChild(st);
  });
});
const page = await ctx.newPage();

// Frame grabber: a JPEG every ~140 ms with its timestamp, so the GIF keeps real timing.
const log = [];
let grabbing = true;
const t0 = Date.now();
const grab = (async () => {
  let i = 0;
  while (grabbing) {
    const at = Date.now() - t0;
    try { await page.screenshot({ path: `${FRAMES}/f${String(i).padStart(4, "0")}.png` }); log.push(at); i++; } catch {}
    await page.waitForTimeout(60);
  }
})();
const pause = (ms) => page.waitForTimeout(ms);
const top = () => page.evaluate(() => window.scrollTo(0, 0));
const type = (loc, text) => loc.pressSequentially(text, { delay: 55 });

await page.goto(BASE, { waitUntil: "networkidle" });
await pause(1800);

// 1. Open an account
await page.locator("button.cta").first().click();
await pause(500);
const form = page.getByRole("form", { name: "Open an account" });
await type(form.getByLabel("Full name"), "Meera Iyer");
await type(form.getByLabel("Email"), `meera${rnd}@example.com`);
await type(form.getByLabel("Phone"), "9820012345");
await form.getByLabel("First deposit").click();
await type(form.getByLabel("First deposit"), "20000");
await pause(500);
await form.locator('button[type="submit"]').click();
await page.waitForURL(/\/account/, { timeout: 20000 });
await pause(2200);

// 2. A normal transfer
await page.goto(BASE + "/send", { waitUntil: "networkidle" });
await pause(700);
await type(page.getByLabel("Amount", { exact: true }), "500");
await type(page.getByLabel(/Account number of the person/), other.accountNumber);
await type(page.getByPlaceholder("What is it for?"), "Lunch");
await pause(600);
await page.locator("form button.cta").click();
await pause(1600);
await page.locator("button.cta").first().click();
await page.waitForURL(/\/transactions\/[^/]+$/, { timeout: 20000 });
await page.getByText(/reached|completed|left your/i).first().waitFor({ timeout: 20000 }).catch(() => {});
await top();
await pause(2600);
const firstId = page.url().split("/").pop();

// 3. An unusual transfer (over 90% of the balance) is held and asks for a code
await page.goto(BASE + "/send", { waitUntil: "networkidle" });
await pause(500);
await type(page.getByLabel("Amount", { exact: true }), "19000");
await type(page.getByLabel(/Account number of the person/), other.accountNumber);
await type(page.getByPlaceholder("What is it for?"), "Laptop");
await pause(500);
await page.locator("form button.cta").click();
await pause(1400);
await page.locator("button.cta").first().click();
await page.waitForURL(/\/transactions\/[^/]+$/, { timeout: 20000 });
const id = page.url().split("/").pop();
const boxes = page.locator('[role="group"] input');
await boxes.first().waitFor({ timeout: 30000 });
await top();
await pause(2200);

// the one-time code is in Redis (the notification service only logs it)
const code = execFileSync("docker", ["exec", "redis", "redis-cli", "get", `verification:otp:${id}`]).toString().trim();
await boxes.first().click();
await page.keyboard.type(code, { delay: 220 });
await pause(600);
await page.getByRole("button", { name: /confirm|send/i }).first().click();
await page.getByText(/reached|completed|left your/i).first().waitFor({ timeout: 20000 }).catch(() => {});
await top();
await pause(2800);

// 4. Back to the passbook
await page.goto(BASE + "/account", { waitUntil: "networkidle" });
await pause(3000);

grabbing = false;
await grab;
await browser.close();

writeFileSync(`${FRAMES}/times.json`, JSON.stringify(log));
execFileSync("python3", ["-I", new URL("./make-gif.py", import.meta.url).pathname, FRAMES, OUT], { stdio: "inherit" });
console.log("wrote", OUT, "first transfer", firstId, "held transfer", id);
