// Measures the numbers quoted in the README against the running stack. Run: node docs/bench.mjs
// Setup uses the account service (:8081) and polling uses the transaction service (:8082) directly, so the gateway's rate limit
// does not distort the timings; the transfers themselves go through the gateway (:8080) like a real client.
const GW = "http://localhost:8080/api/v1", ACC = "http://localhost:8081/api/v1", TXN = "http://localhost:8082/api/v1";
const post = (url, body) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const tag = Date.now().toString().slice(-7);
let n = 0;
const open = async (deposit) => {
  const r = await post(`${ACC}/accounts`, { accountHolderName: "Bench User", email: `b${tag}${n++}@example.com`, phone: "9800000000", accountType: "SAVINGS", initialDeposit: deposit });
  return (await r.json()).accountNumber;
};
const balance = async (a) => Number(await (await fetch(`${ACC}/accounts/${a}/balance`)).json().then((j) => j.balance ?? j));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))];

// 1. End-to-end latency: POST /transactions until the transfer is COMPLETED (credit + notifications fan out after that).
const N = 40, lat = [], end = {};
const receiver = await open(1000);
for (let i = 0; i < N; i += 5) {
  await Promise.all(Array.from({ length: 5 }, async () => {
    const s = await open(10000);
    const t0 = performance.now();
    const r = await post(`${GW}/transactions`, { senderAccountNumber: s, receiverAccountNumber: receiver, amount: 100, description: "bench" });
    const tx = await r.json();
    let st = tx.status;
    while (st === "PROCESSING") { await sleep(25); st = (await (await fetch(`${TXN}/transactions/${tx.id}`)).json()).status; }
    lat.push(performance.now() - t0); end[st] = (end[st] ?? 0) + 1;
  }));
  await sleep(600); // stay under the gateway's 10 requests a second
}
console.log(`latency  n=${N}  p50=${pct(lat, 50).toFixed(0)}ms  p95=${pct(lat, 95).toFixed(0)}ms  max=${Math.max(...lat).toFixed(0)}ms  outcomes=${JSON.stringify(end)}`);

// 2. Overspend race: 10 parallel transfers of 30 against a balance of 100. Exactly 3 may be accepted.
const poor = await open(100), to = await open(1);
const rs = await Promise.all(Array.from({ length: 10 }, () => post(`${GW}/transactions`, { senderAccountNumber: poor, receiverAccountNumber: to, amount: 30, description: "race" })));
const codes = rs.map((r) => r.status);
await sleep(4000);
console.log(`race     accepted=${codes.filter((c) => c < 300).length} rejected=${codes.filter((c) => c >= 400).length} codes=${[...new Set(codes)]} final_balance=${await balance(poor)} (expected 10)`);

// 3. Rate limit: 40 requests fired at once at the gateway.
const burst = await Promise.all(Array.from({ length: 40 }, () => fetch(`${GW}/accounts/${poor}/balance`).then((r) => r.status)));
console.log(`gateway  40 instant requests -> ${burst.filter((c) => c === 200).length} served, ${burst.filter((c) => c === 429).length} rejected with 429`);

// 4. Idempotent credit: the same event id applied 5 times must credit once.
const idem = await open(100);
for (let i = 0; i < 5; i++) await fetch(`${ACC}/accounts/${idem}/credit-once?amount=50&eventId=bench-${tag}`, { method: "PUT" });
console.log(`idempotency  5x credit-once of 50 on 100 -> balance ${await balance(idem)} (expected 150)`);
