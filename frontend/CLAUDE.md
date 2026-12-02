# Passbook frontend

Standing rules for the Next.js app in this folder. It is the front end for the Spring services in the parent repo (gateway on :8080). Where it differs from a parent-level rule, this file wins for work inside `frontend/`.

## Shape

- Next.js App Router, React 19, TypeScript, plain CSS tokens in `app/globals.css`. No UI library, no Tailwind. Add a dependency only when nothing in the repo or the platform does the job.
- The browser talks only to this app. `next.config.ts` forwards `/api/*` to the gateway (`GATEWAY_URL`, default `http://localhost:8080`), so there is no CORS to configure.
- There is no login in the backend. "Signed in" means this browser remembers one account number (`passbook:account`, see `lib/session.tsx`).
- Demo mode (the "Try the demo" button on the start page, remembered for the tab in `sessionStorage`; or for a whole build with `NEXT_PUBLIC_DEMO=true`, which a Vercel build with no `GATEWAY_URL` gets automatically; read it with `useDemo()` in components, `isDemo()` elsewhere): `lib/api.ts` answers from `lib/demoBank.ts`, a small bank kept in `sessionStorage` (gone when the tab closes), so the app works with no backend. A held transfer's code is shown in `components/CodeModal.tsx` (preview, or `NEXT_PUBLIC_DEV_OTP=true` against a backend that exposes it). `components/DemoNotice.tsx` and the bar in `AppShell` say so. Keep `demoBank` in step with the backend rules above; its tests are in `lib/demoBank.test.ts`.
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

The aim is a small, expensive, carefully made bank: one memorable object (the engraved passbook), one memorable moment (the readable transfer timeline), beautiful type, no sign of a template. History: a first version looked generated, was stripped to a monochrome ledger ("very basic"), then rebuilt around a material idea (an engraved passbook), and in December 2026 redesigned as a printed ledger (`docs/redesign/BRIEF.md` has the reasoning, `docs/redesign/before` and `after` the screens). `/design` (development only, or `NEXT_PUBLIC_STYLEGUIDE=true`) shows tokens, type, measured contrast and every component state.

- Tokens (`app/globals.css`, three blocks with identical names: light, `[data-theme="dark"]`, `prefers-color-scheme: dark`). All colours are OKLCH. Roles: paper `--paper`, `--surface`, `--surface-2`; ink `--ink`, `--muted`; hairlines `--rule`, `--rule-strong` (field borders, 3:1); teal `--teal-100/700/800/900` (links and focus 700, the cover 900) with `--on-teal`, `--on-deep`, `--on-deep-muted`; brass `--brass-100`, `--brass-500` (foil, rules, engraving), `--brass-text` (text-safe); `--positive`, `--attention` and their `-bg`; `--solid`, `--solid-hover`, `--on-solid` (primary buttons: teal in light, cream in dark); avatar tints; `--shadow-1`, `--shadow-2` (layered, tinted); `--grain` (paper noise opacity). Old names (`--bg`, `--text`, `--brand*`, `--warm*`, `--line`, `--edge`) stay as aliases in a separate block below, so older rules keep working: write new code with the new names. Dark is a different material (a night-printed ledger: teal-black, dimmed paper text, brass hairlines), not an inversion. `lib/contrast.test.ts` converts OKLCH to sRGB and checks every text pair at 4.5:1 (graphics 3:1) in all three blocks: add a test line with every new token.
- Space is a 4px scale (`--space-1..9`); radii `--radius-xs` 2px (rows, chips), `--radius` 4px (fields, buttons), `--radius-lg` 10px (the passbook card and the transfer slip only). Elevation is hairlines and tone, with the two shadow tokens kept for the passbook and the slip.
- Type: Newsreader (`--font-display`, optical sizes, italic for the wordmark) for the wordmark, page titles, balances and big figures; IBM Plex Sans (300 to 600) for all UI text. Two families only: there is no mono font. Money, account numbers and table figures use `font-variant-numeric: tabular-nums lining-nums`. Always set an amount with `<Money>` (small raised rupee sign, rupees, lighter paise, spoken as words for screen readers; `lib/words.ts`); `Balance` rolls into place once when the value changes. Uppercase micro-labels (`.label`, field labels, table heads, notice labels) are allowed only as printed-form labels, never as an eyebrow above a heading.
- Layout: `.page` is up to 1240px with a fluid gutter; `.grid` is 4 columns on a phone, 8 on a tablet, 12 from 1024px. Pages are editorial and different from each other: a wide column of large type with a narrow column of notes, sticky side summaries where they help. Ledger structure (double rule heads, hairlines, dotted leaders) replaces boxed cards. The only objects are the passbook card (`PassbookCard`) and the transfer slip on the detail page.
- Engraving: `lib/guilloche.ts` generates seeded line-work (variants `band`, `rosette`, `waves`, `moire`) from a string, so an account number prints its own pattern (`Guilloche {seed, colour, density, variant}`; `Microprint {id}` is the tiny repeating "PASSBOOK · PRACTICE BANK · NO REAL MONEY" ribbon). It is the texture of the passbook card, the start page cover, the section rules, empty states (`EmptyArt` is a seal with a small drawing), the 404, error and offline pages (`StatePage`) and the share image (`lib/ogImage.tsx`). Always hairline and faint so text stays legible. The card's foil is the rosette again as a CSS mask with a brass sheen that moves by `transform` with a fine pointer only.
- Components: `PassbookCard`, `Money`/`Balance`, `StatusMark` (glyph + word + hue: held, needs code, completed, refunded, failed; `lib/status.ts` maps the API statuses, `tone` is the hue), `Steps` (the ledger timeline: time column, rail, one marker per step; times only where the services keep them, which is the start and the end), `Countdown` (calm, from `createdAt`: a held transfer is cancelled after 90 seconds, a code works for 5 minutes and the transfer is cancelled after 6; `lib/transferCopy.ts` holds the constants and the plain-language headline for each status), `OtpInput` (shakes once on an error unless reduced motion), `BalanceChart` (step line, direct labels, table fallback), `Notice` classes (`.notice` plus `.alert|.good|.info`: paper, hairline, one coloured bar, a label word, never a red box), `.cta`/`.btn`/`.cta-quiet`/`.text-button`. The statement (`/transactions`, titled Statement) lists transfers and completed top-ups with a running balance worked back from today's balance (`lib/statement.ts`), month totals, dotted leaders, sticky month heads and an A4 print stylesheet.
- State is a glyph and a word, never colour alone. Money that did not move is struck through.
- Still banned: purple or blue gradient heroes, decorative gradients, glassmorphism and backdrop blur, emoji, stock icon-bullet feature grids, bento grids, numbered feature cards, icon circles as decoration, tinted badge pills for status, slogans other than the one product line ("The bank you can read."), more than one bold surface per page, identical rounded cards in a grid.
- Copy is plain and specific, in the user's words (see Audience): say what happens, never a slogan, no internal thresholds or system names. No em dashes, no "It's not X, it's Y". Say "practice bank, no real money" once on the start page and once in the footer.
- Navigation: a quiet top bar (wordmark, account chip with the grouped number, Switch account, theme toggle); from 820px the four places (Home, Send, Statement, Add money) sit in it, below that in a bottom tab bar with safe-area padding. Sending is a focus task: the top bar shrinks to the wordmark and a Close link.
- Every font-size is in `rem`. Inputs are 16px or more (iOS does not zoom). Taps are 44px or more. Hover rules live inside `@media (hover: hover) and (pointer: fine)`; focus rules stay outside. Focus ring is 2px, offset 2px (`--focus`).
- Skeletons match the final size and stand in for client-loaded parts only. Search or filter boxes behave like the transactions filter: "/" focuses, Escape clears, Enter goes to the first result, an aria-live count.
- Every colour is a token in `app/globals.css`. Grain (`--grain-img`) is off for `prefers-reduced-data` and forced colours.

## Motion

Rules from the owner's sys101 project (`sys101/.claude/rules/motion.md`), as they apply here. `lib/motion.test.ts` enforces the CSS ones.

- Tokens in `lib/motion.ts`, mirrored as custom properties in `app/globals.css` (the test fails if they differ): `--dur-fast` 120ms, `--dur-base` 200ms, `--dur-slow` 320ms, `--dur-page` 160ms, `--dur-reveal` 560ms, `--dur-pulse` 1400ms, `--dur-reduced` 80ms, `--dur-stamp` 480ms; `--ease-out` `cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out` `cubic-bezier(0.645, 0.045, 0.355, 1)`. No duration or easing literals in CSS; no `ease-in`; every `transition` names its exact properties, never `all`; no `scale(0)`; no bounce.
- Animate only transform, opacity and colour. Nothing moves by itself: no stagger, no scroll-triggered effects, no fade or rise of a page or section on load. Allowed: what a user's action causes (`.fade-in` on the code form, the order summary, filter results and the payment-confirming card; `TransferDemo` after the visitor presses a button), the skeleton pulse, `.live` breathing, the SuccessMark.
- Press feedback: `scale(0.97)` on `:active` for buttons, `.btn`/`.cta`, `.text-button`, top-bar and tab-bar items, with `transition: transform var(--dur-fast) var(--ease-out)`. The statement rows put it on the `tr`, not the stretched link, so the hit area stays.
- Hover rules sit inside `@media (hover: hover) and (pointer: fine)`; touch gets an `:active` colour. Focus rules stay outside.
- Reduced motion: the `prefers-reduced-motion` block redefines the tokens (`--dur-fast` becomes `--dur-reduced`; `--dur-base`, `--dur-slow`, `--dur-page` become 0ms) and removes transforms (press, rise, breathing), so a helpful fade stays at 80ms and components follow without their own overrides.
- Added with the December 2026 redesign, all caused by an action or an event arriving: the balance rising into place when it changes (`Balance`, Web Animations), the stamp pressed once on a completed transfer (`--dur-stamp` 480ms, opacity and transform), the code boxes shaking once on an error, the passbook card's foil and tilt following a fine pointer, and a 160ms page cross-fade through React's `ViewTransition` where supported. Each has a still equivalent under reduced motion.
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
