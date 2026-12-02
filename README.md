<p align="center">
  <img src="docs/assets/banner.svg" alt="Passbook: the bank you can read" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Adii-Khandelwal/digital-banking-system/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Adii-Khandelwal/digital-banking-system/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-0c3640?style=flat-square">
  <img alt="Java 17+" src="https://img.shields.io/badge/Java-17%2B-0c3640?style=flat-square&logo=openjdk&logoColor=f2ead6">
  <img alt="Spring Boot 4" src="https://img.shields.io/badge/Spring_Boot-4.1-0c3640?style=flat-square&logo=springboot&logoColor=f2ead6">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-0c3640?style=flat-square&logo=nextdotjs&logoColor=f2ead6">
  <img alt="Kafka" src="https://img.shields.io/badge/Kafka-event_driven-0c3640?style=flat-square&logo=apachekafka&logoColor=f2ead6">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-codes_and_limits-0c3640?style=flat-square&logo=redis&logoColor=f2ead6">
  <img alt="MySQL" src="https://img.shields.io/badge/MySQL-8-0c3640?style=flat-square&logo=mysql&logoColor=f2ead6">
  <img alt="Razorpay test mode" src="https://img.shields.io/badge/Razorpay-test_mode-c49a45?style=flat-square&logoColor=0c3640">
  <img alt="Practice bank, no real money" src="https://img.shields.io/badge/no_real_money-practice_bank-c49a45?style=flat-square">
</p>

<h3 align="center">A small bank where every transfer is held, checked and explained.</h3>

<p align="center">
  Six Spring Boot services, a Kafka-driven transfer saga, and a Next.js front end<br>
  that shows ordinary people exactly what is happening to their money.
</p>

<p align="center">
  <a href="#a-look-around">A look around</a> &nbsp;·&nbsp;
  <a href="#measured">Measured</a> &nbsp;·&nbsp;
  <a href="#how-a-transfer-works">How a transfer works</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#the-api">The API</a> &nbsp;·&nbsp;
  <a href="#project-structure">Structure</a>
</p>

<br>

<p align="center">
  <img src="docs/assets/demo.gif" alt="Screen recording: opening an account, a normal transfer completing, and a large transfer held for a one-time code before completing" width="100%">
  <br><sub>A real run against the live stack: a normal transfer, then a large one held for a one-time code.</sub>
</p>

<table align="center">
<tr>
<td align="center" width="25%"><h3>90 ms</h3><sub>median transfer,<br>p95 134 ms</sub></td>
<td align="center" width="25%"><h3>3 of 10</h3><sub>parallel transfers on ₹100<br>accepted, never overspent</sub></td>
<td align="center" width="25%"><h3>6 + 1</h3><sub>Spring Boot services<br>plus a Next.js app</sub></td>
<td align="center" width="25%"><h3>201</h3><sub>unit tests, CI on<br>every push</sub></td>
</tr>
</table>

> [!NOTE]
> Passbook is a **practice bank**. Balances are numbers in a local database and payments run in Razorpay's test mode, so no real money ever moves. The screenshots use sample data.

<br>

## Why it exists

Most banking demos stop at "create account, transfer money". The interesting part is everything that has to go right in between: the money must not be spent twice while a transfer is checked, an odd transfer must be stopped without losing anyone's money, and a user should be able to see which of those things is happening **right now**.

Passbook builds that whole path, end to end, and then makes it readable.

<table>
<tr>
<td width="50%" valign="top">

### For the person using it

- Open an account and send money in under a minute
- Every transfer has its own page that shows **each step** as it happens
- Unusual transfers ask for a one-time code; a wrong code cancels the transfer, refunds the money and blocks the account
- Add money with a card or UPI through Razorpay
- A balance-over-time chart, a month-by-month statement, a "send again" list
- Plain language everywhere, light and dark themes, works on a phone

</td>
<td width="50%" valign="top">

### For the person reading the code

- A **Kafka saga**: hold the money, check it, then complete or compensate
- **Race-safe by construction**: one guarded `UPDATE` decides who may move a transfer, so a late result, a retry and a double-click can never both act
- **Idempotent money**: every credit and refund is keyed, so a retry cannot pay twice
- A **rescue job** that refunds transfers that never finished
- **Signed webhooks**, amount checks and duplicate protection for payments
- A rate-limited **API gateway** that keeps internal money endpoints private

</td>
</tr>
</table>

<br>

## A look around

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/account-dark.png">
    <img src="docs/assets/account-light.png" alt="The Passbook account page: an engraved passbook card with the balance, a balance-over-time chart, and recent activity" width="100%">
  </picture>
</p>

<table>
<tr>
<td width="50%" align="center">
  <img src="docs/assets/start.png" alt="The start page: a deep teal passbook cover with the headline, an example transfer, and the open-account form"><br>
  <sub><b>Start.</b> A new visitor sees a real example of a transfer before they sign up.</sub>
</td>
<td width="50%" align="center">
  <img src="docs/assets/send.png" alt="Send money: recipient, a large amount field and what the balance will be afterwards"><br>
  <sub><b>Send.</b> Mistakes are hard to make: the balance after the transfer is shown live.</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
  <img src="docs/assets/transfer-code.png" alt="A transfer waiting for a one-time code, with its steps"><br>
  <sub><b>A transfer that needs a code.</b> The steps show where it is, and the warning is plain.</sub>
</td>
<td width="50%" align="center">
  <img src="docs/assets/statement.png" alt="The statement, grouped by month with in and out totals"><br>
  <sub><b>Statement.</b> Grouped by month, like a printed passbook page.</sub>
</td>
</tr>
</table>

<details>
<summary><b>On a phone, and in the dark</b></summary>
<br>
<p align="center">
  <img src="docs/assets/phone-account.png" alt="The account page on a phone" width="30%">
  &nbsp;
  <img src="docs/assets/phone-transfer.png" alt="A completed transfer on a phone, dark theme" width="30%">
  &nbsp;
  <img src="docs/assets/phone-send.png" alt="Send money on a phone" width="30%">
</p>
</details>

<br>

## How a transfer works

A transfer is a **saga**: a chain of small steps where every step has an undo. Nothing is ever "half done" for long.

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant T as Transaction service
    participant A as Account service
    participant F as Fraud detection
    participant N as Notification service

    You->>T: Send 500 to another account
    T->>A: Take 500 from the sender (atomic)
    T-->>You: Transfer started (PROCESSING)
    T--)F: transaction.initiated
    alt Looks normal
        F--)T: fraud.check.clean
        T--)A: transaction.completed
        A->>A: Credit the receiver once
        T--)N: Debit and credit alerts
    else Looks unusual
        F--)T: verification.required
        T--)N: Your one-time code
        You->>T: Enter the code
        alt Right code
            T--)A: transaction.completed
        else Wrong code
            T->>A: Refund the sender once
            T--)A: fraud.detected (block the account)
        end
    end
```

The transfer page in the app is a live view of this status:

```mermaid
stateDiagram-v2
    direction LR
    [*] --> PROCESSING: money set aside
    PROCESSING --> COMPLETED: check passed
    PROCESSING --> PENDING_VERIFICATION: looks unusual
    PROCESSING --> FLAGGED: check never answered (90 s)
    PENDING_VERIFICATION --> COMPLETED: right code
    PENDING_VERIFICATION --> FLAGGED: wrong code, expired, or no code (6 min)
    COMPLETED --> [*]
    FLAGGED --> [*]: sender refunded
```

**What counts as unusual** (the defaults in `fraud-detection-service`): more than 5 transfers in a minute, an amount over 5 times the sender's running average, or more than 90% of the balance.

<br>

## Built to be safe

Money code fails in quiet ways, so the guarantees below were each tested against the running system, including the races.

| Guarantee | How it is done |
| --- | --- |
| A transfer never completes **and** refunds | Every status change is one guarded `UPDATE ... WHERE status = :from`. Exactly one caller wins, the others do nothing |
| A late fraud result cannot pay a cancelled transfer | The result is just another caller of that guarded update, and it loses |
| A retry cannot credit twice | Credits and refunds carry an event id (`txn:<id>`, `refund:<id>`) recorded with the credit |
| Two requests cannot overspend an account | Balance changes are single `UPDATE` statements, with the "enough money" check inside the statement. Five parallel transfers against ₹100 let exactly three through |
| A refund and a block cannot overwrite each other | No read-modify-save on accounts anywhere |
| Stuck money is returned | A scheduled job cancels and refunds transfers stuck in `PROCESSING` (90 s) or waiting for a code (6 min), and retries refunds that did not finish |
| Fake "payment received" calls are rejected | The Razorpay webhook checks its HMAC signature, then the amount, then whether it was already applied |
| Internal money endpoints stay internal | The gateway only forwards `GET` and `POST` for accounts, so `credit`, `deduct` and `block` cannot be called from outside |

<br>

## Architecture

```mermaid
flowchart LR
    B["Browser"] --> W["Next.js<br/>:3000"]
    W -->|"/api/*"| G["API gateway<br/>:8080<br/>rate limit"]
    G --> ACC["Account service<br/>:8081"]
    G --> TXN["Transaction service<br/>:8082"]
    G --> PAY["Payment service<br/>:8083"]
    TXN <-->|"events"| K{{"Kafka"}}
    ACC <-->|"events"| K
    PAY -->|"events"| K
    K <-->|"events"| FR["Fraud detection<br/>:8085"]
    K --> NOT["Notification service<br/>:8084"]
    TXN --- R[("Redis<br/>one-time codes")]
    FR --- R
    G --- R
    ACC --- DB[("MySQL")]
    TXN --- DB
    PAY --- DB
    RZ["Razorpay"] -.->|"signed webhook"| PAY
    W -.->|"checkout window"| RZ
```

| Service | Port | What it owns |
| --- | ---: | --- |
| **frontend** | 3000 | The Next.js app. Forwards `/api/*` to the gateway, so there is no CORS to configure |
| **api-gateway** | 8080 | Routing and a Redis-backed rate limit (10 requests a second, bursts of 20) |
| **account-service** | 8081 | Accounts, balances, blocking, idempotent credits |
| **transaction-service** | 8082 | The saga, one-time codes, the rescue job |
| **payment-service** | 8083 | Razorpay orders and the signed webhook |
| **notification-service** | 8084 | Alerts for every event (logged; a mail or SMS sender plugs in here) |
| **fraud-detection-service** | 8085 | Velocity, amount and balance rules |

<details>
<summary><b>Kafka topics</b></summary>
<br>

| Topic | Published by | Consumed by |
| --- | --- | --- |
| `transaction.initiated` | transaction | fraud-detection |
| `fraud.check.clean` | fraud-detection | transaction |
| `verification.required` | fraud-detection | transaction |
| `transaction.otp.generated` | transaction | notification |
| `transaction.completed` | transaction | account, notification |
| `transaction.refunded` | transaction | notification |
| `fraud.detected` | transaction | account, notification |
| `payment.completed` | payment | account, notification |
| `payment.failed` | payment | notification |

</details>

<br>

## Quick start

**You will need** Docker, JDK 17 or newer (built and tested on 23; JDK 27 is too new for Lombok), and Node 24 (`nvm use` reads `frontend/.nvmrc`).

**1. Start MySQL, Redis and Kafka**

```bash
docker compose up -d
```

**2. Add your Razorpay test keys** (free: Razorpay dashboard → test mode → API keys)

```bash
cp payment-service/src/main/resources/application-secrets.yaml.example \
   payment-service/src/main/resources/application-secrets.yaml
# fill in key-id, key-secret and a webhook-secret of your choice
```

That file is git-ignored. The three values can also come from the environment: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.

**3. Start the six services** (one terminal each, or in the background)

```bash
for s in account-service transaction-service payment-service \
         fraud-detection-service notification-service api-gateway; do
  (cd $s && ./mvnw spring-boot:run) &
done
```

**4. Start the front end**

```bash
cd frontend
nvm use && npm install && npm run dev
```

Open **http://localhost:3000**, open an account, and send some money to a second one.

<details>
<summary><b>Adding money needs a public address for the webhook</b></summary>
<br>

Razorpay tells the payment service about a finished payment through a webhook, and it cannot reach `localhost`. Use any tunnel:

```bash
ngrok http 8083
```

In the Razorpay dashboard (Settings → Webhooks) add `https://<your-tunnel>/api/v1/payments/webhook`, choose the same secret as in step 2, and tick `payment.captured` and `payment.failed`. Pay with the test card `4111 1111 1111 1111`, any future date, any CVV.

</details>

<details>
<summary><b>Where do I find the one-time code?</b></summary>
<br>

The notification service writes every alert to its log. For a transfer that asks for a code:

```bash
# in the terminal running notification-service, look for:  Your OTP is: 123456
```

To have the app fill it in for you while developing, start transaction-service with `APP_DEV_EXPOSE_OTP=true` and the front end with `NEXT_PUBLIC_DEV_OTP=true`. The "Fill the code" button then appears. **Never turn this on anywhere real.**

</details>

<br>

## The API

Everything goes through the gateway on `:8080`. The [Postman collection](postman/banking-system.postman_collection.json) has every request, with test scripts that fill in account numbers and ids for you.

| Method | Path | What it does |
| --- | --- | --- |
| `POST` | `/api/v1/accounts` | Open an account |
| `GET` | `/api/v1/accounts/{number}` | An account and its balance |
| `GET` | `/api/v1/accounts/{number}/balance` | Just the balance |
| `POST` | `/api/v1/transactions` | Send money |
| `GET` | `/api/v1/transactions/{id}` | One transfer and its status |
| `GET` | `/api/v1/transactions/account/{number}` | Money sent and received, newest first |
| `POST` | `/api/v1/transactions/{id}/verify?otp=` | Enter the one-time code |
| `POST` | `/api/v1/payments/create-order` | Start an add-money payment |
| `GET` | `/api/v1/payments/account/{number}` | An account's top-ups |
| `POST` | `/api/v1/payments/webhook` | Razorpay's signed payment callback |

<sub>`credit`, `credit-once`, `deduct` and `block` exist on the account service for the other services to call. The gateway deliberately does not forward them.</sub>

<br>

## Measured

Numbers from [`docs/bench.mjs`](docs/bench.mjs), run against the full stack on one laptop (Docker for MySQL, Redis and Kafka; all services running locally):

| What | Result |
| --- | --- |
| Transfer, request to `COMPLETED` (40 transfers, through the gateway, Kafka saga and fraud check) | **p50 90 ms, p95 134 ms**, all 40 completed |
| 10 parallel transfers of ₹30 from an account holding ₹100 | **Exactly 3 accepted**, 7 rejected, final balance ₹10 |
| The same credit event applied 5 times | Credited **once** (₹100 → ₹150) |
| 40 instant requests at the gateway | 20 served, 20 rejected with `429` (burst limit of 20) |

The service sizes: 6 Spring Boot services (44 Java files, about 2,200 lines), 19 REST endpoints, 9 Kafka topics, and an 11-route Next.js front end (about 5,400 lines of TypeScript, 201 unit tests).

```bash
node docs/bench.mjs   # needs the stack running; creates throwaway accounts
node docs/make-demo.mjs   # re-records docs/assets/demo.gif (needs python3 with Pillow)
```

<br>

## Testing

```bash
cd frontend
npm test              # 201 unit tests: money, statuses, balance history, contrast of every colour pair
npx tsc --noEmit && npm run lint
node scripts/otp-check.mjs   # drives the one-time code boxes in a real browser (dev server running)
npm run check:ui      # every page at 1440 and 390 pixels, light and dark, against stubbed data
```

The backend flow was exercised end to end against the running services: account rules, every transfer path, the code and wrong-code paths, the fraud rules, signed and duplicate webhooks, the gateway's limits, and the race and rescue behaviour described above. Those checks were run as throwaway scripts and are not committed yet.

<br>

## Project structure

```text
.
├── account-service/          accounts, balances, idempotent credits
├── transaction-service/      the transfer saga, one-time codes, rescue job
├── payment-service/          Razorpay orders and the signed webhook
├── fraud-detection-service/  velocity, amount and balance rules
├── notification-service/     alerts for every event
├── api-gateway/              routing and rate limiting
├── frontend/                 Next.js app (see frontend/CLAUDE.md for the design rules)
│   ├── app/                  pages: start, account, send, transfers, statement, add money
│   ├── components/           the design system: passbook card, chart, steps, code boxes
│   └── lib/                  money, statuses, balance history and their tests
├── postman/                  a collection for every API
├── docs/                     banner, screenshots, demo recording and the scripts that make them
├── .github/workflows/        CI: front end lint, types and tests; every service compiles
└── docker-compose.yml        MySQL, Redis, Kafka, Zookeeper
```

<br>

## The design

The front end is built around one idea: **an engraved passbook**. Deep teal and brass, a fine banknote-style line pattern drawn from formulas (each account number prints its own, with microprint and a brass foil on the card), and a serif for the big numbers, set as printed ledgers with dotted leaders and a running balance. Every status is a small shape *and* a word, so nothing depends on colour alone. All text meets 4.5:1 contrast in both themes, and a test reads the colour tokens to keep it that way. The words are written for someone who knows nothing about the technology underneath. The reasoning is in [`docs/redesign/BRIEF.md`](docs/redesign/BRIEF.md), the before and after screens are in `docs/redesign/`, and `npm run dev` serves a `/design` page with the tokens, measured contrast and every component state.

<br>

## Known limits

- **No sign-in.** An account number is the "session", which is fine for a practice bank and not for a real one.
- **The rate limit sees one visitor** when requests come through the Next.js proxy, because the proxy does not forward the visitor's address. Behind a real reverse proxy that sets `X-Forwarded-For`, the gateway uses it.
- **The notification service logs alerts** instead of sending mail or SMS.
- **No automated backend tests are committed yet.** The Java services have no test suite in the build.

<br>

<p align="center">
  <sub>Practice bank. No real money is used. Payments run in Razorpay's test mode.</sub>
</p>
