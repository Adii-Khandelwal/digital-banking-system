# Passbook (frontend)

The web front end for the banking system in the parent folder: open an account, send money, add money through Razorpay test mode, and watch each transfer go through its safety check.

## Run it

1. Start the Java services (gateway on 8080 and the five services behind it) and Redis, MySQL and Kafka from `docker-compose.yml`.
2. In this folder:

```
source ~/.nvm/nvm.sh && nvm use
npm install
npm run dev
```

Open http://localhost:3000. `/api/*` is forwarded to the gateway; set `GATEWAY_URL` if it is not on `http://localhost:8080`.

## Pages

| Path | What it does |
| - | - |
| `/` | Open an account, or open a passbook with an account number |
| `/account` | Balance, recent activity, details |
| `/send` | Send money: form, review, then the transfer page |
| `/transactions` | Statement with search and filters |
| `/transactions/{id}` | One transfer: status, the saga steps, and the one-time code form when asked |
| `/add-money` | Razorpay checkout, then waits for the webhook to credit the account |
| `/status` | Health of every service |

## Development switches

- `NEXT_PUBLIC_DEV_OTP=true` shows "Fill the code (development only)" on the code form. It needs transaction-service started with `APP_DEV_EXPOSE_OTP=true`. Without them the code is in the notification-service log.

## Checks

```
npx tsc --noEmit
npm run lint
npm test
npm run check:ui     # needs the dev server; uses stubbed API data
```

Design and code rules are in `CLAUDE.md`.
