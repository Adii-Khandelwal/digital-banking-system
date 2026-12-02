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

The aim is a bank that looks made by a person with taste: a recognisable brand, banknote and passbook character, calm depth, and never a template. History: a first version looked generated (green hero card, icon circles, tinted pills, slogan, icon bullets), was stripped to a monochrome ledger, and the owner then found that "very basic". The current system brings richness back through a material idea (an engraved passbook) rather than through template chrome.

- Tokens (`app/globals.css`, three blocks with identical names: light, `[data-theme="dark"]`, `prefers-color-scheme: dark`). Paper `--bg`, `--surface`, `--surface-2`; ink `--text`, `--muted`, `--line`, `--edge`. Brand is passbook ink teal: `--brand` (links, focus, current item), `--brand-strong`, `--brand-tint` (current nav item, hovered row, focus halo), `--brand-deep` (the passbook cover) with `--on-deep` / `--on-deep-muted`. Warm second colour is brass: `--warm` (text-safe), `--warm-line` (engraving, hairline frames, illustration accents), `--warm-tint`. `--positive` / `--positive-bg` for money in and done; `--attention` / `--attention-bg` for problems only. Primary buttons are `--solid` / `--solid-hover` / `--on-solid` (brand fill). Avatar tints `--av1..6-bg/fg`. Depth: `--shadow-1` (resting surfaces), `--shadow-2` (the passbook, tooltips); radii `--radius` 8px and `--radius-lg` 14px. `lib/contrast.test.ts` checks every text pair at 4.5:1 (graphics 3:1) in all three blocks and that the blocks define the same names: add a test line with every new token.
- Type: Newsreader (`--font-display`, optical sizes) for page titles, the logo word, the balance and chart end values; IBM Plex Sans for all UI text and section headings; IBM Plex Mono for account numbers, references, table amounts and code boxes. Never Inter, Geist or Space Grotesk.
- Character: `Guilloche` (fine engraved line-work, parametric SVG) is the texture of the `.passbook` cover, `.brand-panel` and the sidebar head, always faint and hairline. Ledger heads are a double rule (`3px double var(--edge)`), like a printed passbook page. The logo is a passbook cover with ruled lines, the last one brass (`LogoMark`, mirrored in `public/icon.svg`).
- Surfaces: `.passbook` is the one bold surface (deep ink, brass frame, guilloche band and rosette, cream type, inverted buttons); use it once per page at most, for the account balance. `.card` holds forms, `.panel` holds lists and summaries, `.brand-panel` is a quiet tinted brand moment. Notices: `.notice`, `.notice.alert`, `.notice.good`, `.notice.info`, always with a `.notice-label` word.
- Shared components: `Guilloche {variant?: "band" | "rosette"; className?}`; `Avatar {name?; digits?; size?; className?}` (initials or last four digits on a stable tint, decorative, always next to the name or number as text); `BalanceChart {points: {at, balance}[]; title?; height?}` (step line over a pale area from zero, labelled start and end, hover / touch / arrow-key readout, text summary, "Show as a table"); `EmptyArt {kind: "transactions" | "topups" | "waiting" | "notfound"; size?; label?}` (use inside `.empty-state` with `.empty-state-title` and a `p`); `SuccessMark {size?; label?; tone?: "positive" | "brand"}` (ring and tick draw once). Buttons: `.btn` / `.cta` primary, `.cta-quiet` secondary, `.btn-block` full width, `.text-button` brand link-button; every button has hover, pressed (scale 0.97), focus ring and disabled states.
- State is a shape and a word, never colour alone (`StatusMark`, `Steps`; done marks are green, attention red). Money in the table is mono, right aligned, with a sign and a hidden word; completed money in is also `--positive` (`.amount.in`).
- Now allowed (they make it feel finished): brand fills on primary buttons and the passbook, soft shadows from the two tokens, avatars beside people and accounts, icons in the sidebar nav, the display serif for titles and big numbers, line illustrations for empty states, one gentle area fill under the chart.
- Still banned (they made it look generated): purple or blue gradient heroes, decorative gradients, glassmorphism and backdrop blur, emoji, stock icon-bullet feature grids, bento grids, numbered feature cards, icon circles as decoration, tinted badge pills for status, ALL-CAPS eyebrows, slogans, more than one bold surface per page.
- Copy is plain and specific, in the user's words (see Audience): say what happens, never a slogan, no internal thresholds or system names. No em dashes, no "It's not X, it's Y".
- Navigation: a sidebar from 1000px (guilloche head, logo, icon plus text items with a brand bar on the current one, avatar and account at the foot), a bottom tab bar with icons on a phone.
- Every font-size is in `rem`. Inputs are 16px or more (iOS does not zoom). Taps are 44px or more. Hover rules live inside `@media (hover: hover) and (pointer: fine)`; focus rules stay outside.
- Motion: see the Motion section below.
- Skeletons match the final size and stand in for client-loaded parts only. Search or filter boxes behave like the transactions filter: "/" focuses, Escape clears, Enter goes to the first result, an aria-live count.
- Every colour is a token in `app/globals.css`.

## Motion

Rules from the owner's sys101 project (`sys101/.claude/rules/motion.md`), as they apply here. `lib/motion.test.ts` enforces the CSS ones.

- Tokens in `lib/motion.ts`, mirrored as custom properties in `app/globals.css` (the test fails if they differ): `--dur-fast` 120ms, `--dur-base` 200ms, `--dur-slow` 320ms, `--dur-page` 160ms, `--dur-reveal` 560ms, `--dur-pulse` 1400ms, `--dur-reduced` 80ms; `--ease-out` `cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out` `cubic-bezier(0.645, 0.045, 0.355, 1)`. No duration or easing literals in CSS; no `ease-in`; every `transition` names its exact properties, never `all`; no `scale(0)`; no bounce.
- Animate only transform, opacity and colour. Nothing moves by itself: no stagger, no scroll-triggered effects, no fade or rise of a page or section on load. Allowed: what a user's action causes (`.fade-in` on the code form, the order summary, filter results and the payment-confirming card; `TransferDemo` after the visitor presses a button), the skeleton pulse, `.live` breathing, the SuccessMark.
- Press feedback: `scale(0.97)` on `:active` for buttons, `.btn`/`.cta`, `.text-button`, sidebar and tab-bar items, with `transition: transform var(--dur-fast) var(--ease-out)`. The statement rows put it on the `tr`, not the stretched link, so the hit area stays.
- Hover rules sit inside `@media (hover: hover) and (pointer: fine)`; touch gets an `:active` colour. Focus rules stay outside.
- Reduced motion: the `prefers-reduced-motion` block redefines the tokens (`--dur-fast` becomes `--dur-reduced`; `--dur-base`, `--dur-slow`, `--dur-page` become 0ms) and removes transforms (press, rise, breathing), so a helpful fade stays at 80ms and components follow without their own overrides.
- Named exceptions: the theme reveal (`clip-path` circle over `--dur-reveal`, in `ThemeToggle.tsx`, pointer clicks only); `Reveal` (`grid-template-rows` 0fr to 1fr over `--dur-base` while content fades and rises 6px; small disclosure content only, used for the chart's "Show as a table"); the SuccessMark's stroke draw (`stroke-dashoffset`, once per success, no transform equivalent).
- Slow navigation: `components/NavPending.tsx` shows the LogoMark, breathing, centred, when a clicked internal link has not arrived after 400ms (10s limit; instant and still under reduced motion; never for a keyboard-started click).
- In-page links glide (`lib/glide.ts`, 320ms up to 700ms, eased, stopped by touch, wheel or key; instant under reduced motion). A keyboard-started click moves and focuses at once.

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
