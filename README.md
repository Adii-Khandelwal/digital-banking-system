<p align="center">
  <img src="docs/assets/banner.svg" alt="Passbook: the bank you can read" width="100%">
</p>

<h3 align="center">A small bank where every transfer is held, checked and explained.</h3>

<p align="center">
  <a href="https://github.com/Adii-Khandelwal/digital-banking-system/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Adii-Khandelwal/digital-banking-system/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <img alt="Java 17" src="https://img.shields.io/badge/Java-17-0c3640?style=flat-square&logo=openjdk&logoColor=f2ead6">
  <img alt="Spring Boot" src="https://img.shields.io/badge/Spring_Boot-6_services-0c3640?style=flat-square&logo=springboot&logoColor=f2ead6">
  <img alt="Kafka" src="https://img.shields.io/badge/Kafka-saga-0c3640?style=flat-square&logo=apachekafka&logoColor=f2ead6">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-0c3640?style=flat-square&logo=nextdotjs&logoColor=f2ead6">
  <img alt="Practice bank, no real money" src="https://img.shields.io/badge/no_real_money-practice_bank-c49a45?style=flat-square">
</p>

<p align="center">
  <img src="docs/assets/demo.gif" alt="Recording: a transfer completing, then a large transfer held for a one-time code" width="100%">
  <br><sub>A real run against the live stack: a normal transfer, then a large one held for a one-time code.</sub>
</p>

<table align="center">
<tr>
<td align="center" width="25%"><h3>90 ms</h3><sub>median transfer<br>p95 134 ms</sub></td>
<td align="center" width="25%"><h3>3 of 10</h3><sub>parallel transfers on ₹100<br>accepted, never overspent</sub></td>
<td align="center" width="25%"><h3>6 + 1</h3><sub>Spring Boot services<br>plus a Next.js app</sub></td>
<td align="center" width="25%"><h3>211</h3><sub>unit tests<br>CI on every push</sub></td>
</tr>
</table>

<p align="center">
  <a href="#try-it-in-your-browser">Try it</a> &nbsp;·&nbsp;
  <a href="#how-a-transfer-works">How it works</a> &nbsp;·&nbsp;
  <a href="#why-the-money-is-safe">Safety</a> &nbsp;·&nbsp;
  <a href="#architecture">Design</a> &nbsp;·&nbsp;
  <a href="#run-it">Run it</a> &nbsp;·&nbsp;
  <a href="#measured">Numbers</a>
</p>

> [!NOTE]
> Passbook is a **practice bank**. Balances are numbers in a local database and payments use Razorpay's test mode, so no real money ever moves.

## Try it in your browser

The backend is six Spring Boot services plus Kafka, Redis and MySQL, which is a lot to keep online for a portfolio. So the front end has a **demo mode**: flip the **Demo mode** switch at the top of the start page and a small bank runs inside the browser, with a strip across every page saying so. Accounts, transfers, the safety check, one-time codes, refunds and top-ups all work, the code appears in a pop-up with a Copy button, and nothing is saved: it all lives in the tab and is gone when you close it.

**On Vercel:** import the repo, set the root directory to `frontend`, and deploy. With no `GATEWAY_URL` set, the whole site is the demo (no button needed). To get a code asked for, send more than 90% of your balance in one go.

To run the front end alone, `cd frontend && npm install && npm run dev`, then press the button. `NEXT_PUBLIC_DEMO=true` makes a build demo-only.

## What is inside

<table>
<tr>
<td width="50%" valign="top">

**For the person using it**

- Open an account and send money in under a minute
- Every transfer has a page that shows **each step** as it happens
- Unusual transfers ask for a one-time code; a wrong code cancels the transfer, refunds the money and blocks the account
- Balance chart, monthly statement, light and dark themes, works on a phone

</td>
<td width="50%" valign="top">

**For the person reading the code**

- A **Kafka saga**: hold the money, check it, then complete or refund
- **Race-safe**: one guarded `UPDATE` decides who may move a transfer
- **Idempotent credits**: a retry can never pay twice
- A **rescue job** that refunds transfers that never finished
- **Signed webhooks** for payments, and a rate-limited gateway

</td>
</tr>
</table>

<table>
<tr>
<td width="50%" align="center"><img src="docs/assets/start.png" alt="The start page"><br><sub><b>Start.</b> A real example before you sign up.</sub></td>
<td width="50%" align="center"><img src="docs/assets/send.png" alt="Send money"><br><sub><b>Send.</b> The balance afterwards is shown live.</sub></td>
</tr>
<tr>
<td width="50%" align="center"><img src="docs/assets/transfer-code.png" alt="A transfer waiting for a code"><br><sub><b>A held transfer.</b> The steps show where it is.</sub></td>
<td width="50%" align="center"><img src="docs/assets/statement.png" alt="The statement"><br><sub><b>Statement.</b> Grouped by month, like a passbook page.</sub></td>
</tr>
</table>

## How a transfer works

A transfer is a **saga**: a chain of small steps where every step has an undo, so nothing stays half done.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/transfer-sequence-dark.svg">
    <img src="docs/diagrams/transfer-sequence-light.svg" alt="Sequence of a transfer: you send money to the transaction service, which takes it from the sender's account and asks the fraud check. If the check is clean the receiver is credited once; if the transfer looks unusual, you enter a one-time code and then the receiver is credited once. A wrong code refunds the sender and blocks the account." width="100%">
  </picture>
</p>

"Unusual" means more than 5 transfers in a minute, an amount over 5 times the sender's average, or more than 90% of the balance.

## Why the money is safe

| Guarantee | How |
| --- | --- |
| A transfer never completes **and** refunds | Every status change is one guarded `UPDATE ... WHERE status = :from`; exactly one caller wins |
| A retry cannot credit twice | Credits and refunds carry an event id recorded with the credit |
| Two requests cannot overspend | The balance check lives inside the single `UPDATE` statement |
| Stuck money comes back | A scheduled job refunds transfers stuck in processing or waiting for a code |
| Fake "payment received" calls fail | The webhook checks its HMAC signature, then the amount, then duplicates |
| Internal money endpoints stay internal | The gateway forwards only account `GET` and `POST`, never `credit`, `deduct` or `block` |

## Architecture

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/architecture-dark.svg">
    <img src="docs/diagrams/architecture-light.svg" alt="System architecture: a Next.js app calls an API gateway, which routes to account, transaction and payment services. The services, a fraud check and a notification service exchange events through Kafka, and each service owns its own MySQL schema." width="100%">
  </picture>
</p>

## Under the hood

Every transfer moves through four states, and each move is a single guarded `UPDATE`, which is why a late fraud result or a double-click can never win twice.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/transfer-states-dark.svg">
    <img src="docs/diagrams/transfer-states-light.svg" alt="State machine of a transfer: PROCESSING goes to COMPLETED on a clean check, to PENDING_VERIFICATION when the transfer looks unusual, or to FLAGGED when the check never answers within 90 seconds. PENDING_VERIFICATION goes to COMPLETED on the right code, or to FLAGGED on a wrong code or after 6 minutes." width="100%">
  </picture>
</p>

Each service owns its own database. Nothing joins across them: a transfer or a payment points at an account by its number and follows it through events.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/data-model-dark.svg">
    <img src="docs/diagrams/data-model-light.svg" alt="Data model: transactions, accounts plus processed_events, and payments, in three separate databases, linked only by account number." width="100%">
  </picture>
</p>

<sub>Drawn from the code with `python3 docs/make-diagrams.py` (light and dark, in the app's own colours).</sub>

## Run it

You need Docker, JDK 17 or newer (JDK 27 is too new for Lombok) and Node 24.

```bash
docker compose up -d                                   # MySQL, Redis, Kafka
cp payment-service/src/main/resources/application-secrets.yaml.example \
   payment-service/src/main/resources/application-secrets.yaml   # add your Razorpay test keys

for s in account-service transaction-service payment-service \
         fraud-detection-service notification-service api-gateway; do
  (cd $s && ./mvnw spring-boot:run) &
done

cd frontend && npm install && npm run dev              # http://localhost:3000
```

<details>
<summary><b>Adding money, and finding the one-time code</b></summary>
<br>

Razorpay's webhook cannot reach `localhost`, so tunnel the payment service (`ngrok http 8083`) and add `https://<tunnel>/api/v1/payments/webhook` in the Razorpay dashboard for `payment.captured` and `payment.failed`. Test card: `4111 1111 1111 1111`.

The notification service logs every alert, so the code is in its log (`Your OTP is: ...`). For development, start transaction-service with `APP_DEV_EXPOSE_OTP=true` and the front end with `NEXT_PUBLIC_DEV_OTP=true` to get a "Fill the code" button. Never enable that anywhere real.

</details>

Every request is in the [Postman collection](postman/banking-system.postman_collection.json).

## Measured

From [`docs/bench.mjs`](docs/bench.mjs), run on one laptop against the full local stack:

| What | Result |
| --- | --- |
| 40 transfers, request to `COMPLETED`, through the gateway, Kafka and the fraud check | **p50 90 ms, p95 134 ms**, all completed |
| 10 parallel transfers of ₹30 from ₹100 | **exactly 3 accepted**, final balance ₹10 |
| The same credit applied 5 times | credited **once** |
| 40 instant requests at the gateway | 20 served, 20 rejected with `429` |

Size: 44 Java files (about 2,200 lines), 19 REST endpoints, 9 Kafka topics, 11 front-end routes (about 5,400 lines of TypeScript).

## Tests

```bash
cd frontend && npm test && npx tsc --noEmit && npm run lint   # 211 tests, including the in-browser bank's rules
node docs/bench.mjs                                           # the numbers above (stack running)
```

CI runs these on every push and compiles all six services. The Java services have no committed test suite yet; their flows were checked end to end against the running system.

## Design

The front end is built around one idea: an **engraved passbook**. Deep teal and brass, banknote-style line work drawn from formulas, a serif for the big numbers, every status a shape *and* a word, and text that meets 4.5:1 contrast in both themes (a test keeps it that way). The reasoning is in [`docs/redesign/BRIEF.md`](docs/redesign/BRIEF.md).

## Known limits

- **No sign-in.** An account number is the "session", fine for a practice bank and not for a real one.
- **Alerts are logged,** not sent by mail or SMS.
- **The rate limit sees one visitor** behind the Next.js proxy, because the proxy does not forward the visitor's address.

<p align="center">
  <sub>Practice bank. No real money is used. Payments run in Razorpay's test mode. MIT license.</sub>
</p>
