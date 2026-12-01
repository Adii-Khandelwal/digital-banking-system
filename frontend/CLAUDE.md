# Passbook frontend

Standing rules for the Next.js app in this folder. It is the front end for the Spring services in the parent repo (gateway on :8080). Where it differs from a parent-level rule, this file wins for work inside `frontend/`.

## Shape

- Next.js App Router, React 19, TypeScript, plain CSS tokens in `app/globals.css`. No UI library, no Tailwind. Add a dependency only when nothing in the repo or the platform does the job.
- The browser talks only to this app. `next.config.ts` forwards `/api/*` to the gateway (`GATEWAY_URL`, default `http://localhost:8080`), so there is no CORS to configure.
- There is no login in the backend. "Signed in" means this browser remembers one account number (`passbook:account`, see `lib/session.tsx`).
- `lib/` holds the pure logic (money, status, otp, api, search) and its tests. Components stay thin.

## Backend facts the UI depends on

- Amounts are JSON numbers; timestamps are zone-less local date-times. Parse them as local time (`lib/money.ts`).
- Transfer statuses: PENDING, PROCESSING, PENDING_VERIFICATION, COMPLETED, FAILED, FLAGGED. A wrong one-time code does not return an error: it returns FLAGGED, refunds the sender and blocks the account. So the code form never submits by itself and warns before the button.
- Account service answers a missing account with 404; the gateway rate limiter answers 429.
- `GET /api/v1/transactions/{id}/dev-otp` exists only when transaction-service runs with `APP_DEV_EXPOSE_OTP=true`; the UI shows its button only when `NEXT_PUBLIC_DEV_OTP=true`.
- After a Razorpay payment the credit arrives by webhook a moment later: the Add money page polls the payments list until the payment is COMPLETED.

## Audience

The user is an ordinary person who knows nothing about the technology, not a developer. No user-facing text may name services, gateways, ports, APIs, databases, webhooks, storage keys or environment variables. Write plain words at an everyday reading level, say what is happening and what to do next, and make every error say what went wrong and what to do. Developer aids (the development OTP button) stay hidden unless a build flag turns them on. "Practice bank, no real money" is said once, simply. The only brand name shown is Razorpay, as the payment partner, on the payment step and in Privacy.

## Design

The aim is a tool that looks made by someone, not generated: neutral, dense, specific, with one point of view. These rules came from reviewing a first version that looked like a template (green hero card, icon circles, tinted pills, a slogan, icon bullets, numbered cards) and replacing it.

- Palette: warm off-white and near-black, one blue used only for links, focus and the current item, one red for problems, black primary buttons. Dark theme from the same token names. No gradients, no shadows, one radius (6px), no brand-colour fills.
- Type: IBM Plex Sans for text, IBM Plex Mono for account numbers, references, amounts and the code boxes. Page titles are small (about 1.5 to 1.9rem); hierarchy comes from weight and rules, not size.
- Structure from rules and whitespace, not boxes: the statement is a real table on a laptop (`.ledger-table`) and stacked rows on a phone; details are definition lists between thin rules. Cards only hold forms. No icon circles beside rows, no tinted badge pills, no numbered feature cards, no icon bullet lists, no hero.
- State is a small shape and a word, never colour alone (`StatusMark`, `Steps`). Money in the table is mono, right aligned, with a sign and a hidden word ("Sent", "Received").
- Copy is plain and specific, in the user's words (see Audience): say what happens, never a slogan, no internal thresholds or system names. No em dashes, no "It's not X, it's Y".
- Navigation: a text-only sidebar on a laptop (from 1000px), a bottom tab bar with icons on a phone. Icons appear only there and on the theme toggle and copy button.
- Every font-size is in `rem`. Inputs are 16px or more (iOS does not zoom). Taps are 44px or more. Hover rules live inside `@media (hover: hover) and (pointer: fine)`; focus rules stay outside.
- Motion: 120ms / 200ms / 320ms, ease-out `cubic-bezier(0.23, 1, 0.32, 1)`; animate only transform, opacity and colour. Under reduced motion nothing moves. The one `clip-path` exception is the theme reveal.
- Skeletons match the final size and stand in for client-loaded parts only. Search or filter boxes behave like the transactions filter: "/" focuses, Escape clears, Enter goes to the first result, an aria-live count.
- Every colour is a token in `app/globals.css`; `lib/contrast.test.ts` reads the tokens in all three theme blocks.

## Security and privacy

- Response headers come from `lib/securityHeaders.ts` (production only). The one third party is Razorpay checkout, loaded after a click (`components/RazorpayButton.tsx`). A new origin means a conscious edit there, a test change and a note on the Privacy page.
- Nothing from the user is injected as HTML. Never `dangerouslySetInnerHTML` except the fixed theme script in `app/layout.tsx`.
- No secrets in this folder. Razorpay keys live in the payment service.

## Working here

- Node 24 (`.nvmrc`): `source ~/.nvm/nvm.sh && nvm use`.
- `npm run dev` on :3000 (leave it up), `npx tsc --noEmit`, `npm run lint`, `npm test`.
- While the dev server is up, build elsewhere: `NEXT_DIST_DIR=.next-build npx next build`, then delete that folder. A build over a running `next dev` breaks it.
- `npm run check:ui` drives every page with stubbed API data (`DATA=demo|worst`) at 1440 and 390, light and dark. Run it after any visible change and look at the screenshots in `shots/`.
- A feature is not done until it works at 390px (touch) and 1440px (keyboard), light and dark, with no sideways scroll. Say what you did not check (Safari, a real phone, the live Razorpay window).
- Work on a branch, not `main`. Commit messages carry no Claude co-author line in this repo.
