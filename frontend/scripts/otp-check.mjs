// Drives the one-time code boxes in a real browser against stubbed API data: fast typing, backspace, paste, letters, confirm.
// Needs the dev server on :3000. Run: node scripts/otp-check.mjs
import { chromium } from "playwright";
const ME = "347739561377";
const acct = { id:"a1", accountNumber:ME, accountHolderName:"Aditya Khandelwal", email:"a@x.com", phone:"1", accountType:"SAVINGS", status:"ACTIVE", balance:5000, dailyInterestLimit:1, createdAt:"2026-12-01T10:00:00" };
const tx = (status) => ({ id:"tv", senderAccountNumber:ME, receiverAccountNumber:"112233445566", amount:11000, type:"TRANSFER", status, description:"Laptop", failureReason:null, referenceNumber:"r", createdAt:"2026-12-01T18:20:00", completedAt:null });
const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{width:390,height:844}, hasTouch:true });
await ctx.addInitScript(() => localStorage.setItem("passbook:account","347739561377"));
const page = await ctx.newPage(); let posted = null;
await page.route("**/api/**", (r) => { const u=new URL(r.request().url()).pathname;
  if (r.request().method()==="POST" && u.endsWith("/verify")) { posted = new URL(r.request().url()).searchParams.get("otp"); return r.fulfill({json:tx("COMPLETED")}); }
  if (u.endsWith("/transactions/tv")) return r.fulfill({json: tx(posted ? "COMPLETED":"PENDING_VERIFICATION")});
  if (u.includes("/transactions/account/")) return r.fulfill({json:[]});
  if (u.includes("/accounts/")) return r.fulfill({json:acct});
  r.fulfill({status:404,json:{}}); });
await page.goto("http://localhost:3000/transactions/tv", { waitUntil:"networkidle" });
const boxes = page.locator('[role="group"] input'); const n = await boxes.count();
const vals = async () => (await boxes.evaluateAll(els => els.map(e => e.value))).join("");
const btn = page.getByRole("button", { name: /confirm|send/i }).first();
console.log("boxes:", n, "| confirm disabled when empty:", await btn.isDisabled());
await boxes.first().click(); await page.keyboard.type("12"); console.log("typed 12 ->", JSON.stringify(await vals()));
await page.keyboard.type("3456"); console.log("typed 3456 ->", await vals(), "| confirm enabled:", !(await btn.isDisabled()));
await page.keyboard.press("Backspace"); await page.keyboard.press("Backspace"); console.log("2 backspaces ->", JSON.stringify(await vals()), "| confirm disabled:", await btn.isDisabled());
await boxes.first().click();
await page.evaluate(() => { const el = document.querySelector('[role="group"] input'); const dt = new DataTransfer(); dt.setData("text","987 654"); el.dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true})); });
console.log("paste '987 654' ->", await vals());
await page.keyboard.press("ArrowLeft"); await page.keyboard.type("1"); console.log("letters rejected:", await (async()=>{ await boxes.first().click(); await page.keyboard.type("a"); return await vals(); })());
await btn.click(); await page.waitForTimeout(800);
console.log("verify request sent with code:", posted, "| page shows:", (await page.locator("main").innerText()).split("\n").filter(l=>/sent|completed|reached|left your/i.test(l)).slice(0,2).join(" / "));
await b.close();
