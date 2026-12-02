# Passbook redesign: brief (for approval)

Branch: `redesign/engraved-passbook`. Scope: `frontend/` only. Before-screenshots: `docs/redesign/before/` (48 images: every page, 390 and 1440, light and dark; start page signed-out).

## 0. Where we start (discovery)

The app is not a blank slate. It already has Newsreader + IBM Plex (Sans, Mono), a brass/teal palette, a parametric `Guilloche` (band and rosette, **not seeded**), a TransferDemo, a chart with table fallback, OTP boxes, a contrast test and a motion-token test. Weak points seen in the screenshots:

- Everything reads as the same white rounded card on grey-green paper (start page, account, detail). The "ledger" idea is only half done.
- Guilloche is faint wallpaper, not an object: no per-account pattern, no microprint, no foil, none on the 404, empty states or OG image.
- Radius 8/14 and a 1px grey border everywhere; shadows are generic soft drops.
- Money has no rupee/paise treatment; labels are plain sentence-case; no print statement; no `/design` route; no OG image, manifest or apple-touch icon.
- Navigation is a 240px sidebar on desktop; you asked for a quiet top bar.
- Start page: centred-ish hero with a form card floating over it; the sections below are alternating text + white card.

**Pages and states that exist:** `/` (start, open account / sign in, live demo), `/account`, `/send` (form, review, code step), `/transactions` (statement, filter), `/transactions/[id]` (PENDING, PROCESSING, PENDING_VERIFICATION with code form, COMPLETED, FAILED, FLAGGED), `/add-money` (Razorpay: idle, creating, window open, polling, success, failed), `/status`, `/privacy`, `/terms`, `not-found`. Missing: error boundary, offline page, `/design`.

## 1. Conflicts with `frontend/CLAUDE.md` (your call)

`frontend/CLAUDE.md` is the standing rule set. Your prompt overrides it where it is more specific; I will update CLAUDE.md to match. Please confirm each:

| Topic | CLAUDE.md today | This brief | Decision I will take unless you object |
|---|---|---|---|
| ALL-CAPS eyebrows | banned | wanted for field labels and table heads | Allowed **only** as form-field labels and table column heads (small caps via `font-variant-caps`/uppercase + 0.08em tracking). Still no eyebrows above headings. |
| Em dashes | none in copy | "en/em dashes" | En dashes for ranges and dates; **no em dashes in copy** (keep the rule). |
| Motion | nothing moves on its own | balance roll, timeline reveal, stamp, foil tilt, view transitions | All are caused by a user action or a real event arriving, so they fit. Foil tilt follows the pointer only. No load animations, no staggers. |
| Press feedback | `scale(0.97)` | "press feedback, not scale-bounce" | Keep 0.97 with ease-out, no overshoot (it is not a bounce). |
| Radii | 8 / 14 | not uniform | 2 / 4 / 10: inputs and buttons 4, rows 2, the passbook card and transfer summary 10. |
| Mono for account numbers | Plex Mono | two families only | Drop Plex Mono. Account numbers use the sans with tabular lining numerals. |
| Navigation | sidebar from 1000px | quiet top bar | Top bar everywhere; bottom tab bar on phones. Sidebar removed. |
| One bold surface per page | yes | cover + card | Kept: start page cover; account page passbook card. |

## 2. Brand

- **Three adjectives:** exact, calm, printed.
- **Three anti-adjectives:** playful, glossy, hurried.
- Voice: a private bank's letter. Short sentences, concrete nouns, no slogans.

## 3. Type system

**Pairing: Newsreader (display, balances, titles) + IBM Plex Sans (UI).** Decision rather than change-for-change: Newsreader is a text-first serif with real optical sizes, so it holds up from a 14px figure to a 72px balance without the soft/wonky character of Fraunces; Plex Sans has proper tabular lining numerals, a slightly engineered, form-like voice that suits a ledger, and is already loaded. Dropped: Plex Mono (third family). Rejected: Instrument Serif (one weight, no small sizes), Geist/Inter (banned look).

| Step | Ratio 1.250, base 17px | Family / weight | Line-height | Tracking |
|---|---|---|---|---|
| Display | `clamp(2.75rem, 1.6rem + 4.6vw, 5rem)` | Newsreader 400, opsz 72 | 1.02 | −0.02em |
| Title (h1) | `clamp(2rem, 1.5rem + 2vw, 3rem)` | Newsreader 400 | 1.08 | −0.015em |
| Heading (h2) | 1.6rem | Newsreader 500 | 1.15 | −0.01em |
| Subhead (h3) | 1.15rem | Plex Sans 600 | 1.3 | 0 |
| Body | 1.0625rem (17px) | Plex Sans 400 | 1.55 | 0 |
| Small | 0.9rem | Plex Sans 400 | 1.45 | 0.005em |
| Micro-label | 0.75rem | Plex Sans 600, uppercase | 1.2 | +0.09em |

- **Money:** `font-variant-numeric: tabular-nums lining-nums`, right-aligned in columns. `<Money>` renders `₹` at 0.62em raised to cap height in `--muted`-ish tone, rupees at full size, paise in 0.7em lighter weight, with a non-breaking space where an amount meets a word, and a screen-reader string ("five hundred rupees and fifty paise").
- Typographic details: curly quotes and apostrophes, en dashes, `text-wrap: balance` on headings and `pretty` on paragraphs, `hanging-punctuation: first` where supported, `font-optical-sizing: auto`.
- All sizes in `rem`; inputs 16px or more; fonts via `next/font` (swap, latin subset).

## 4. Colour system (OKLCH; roles; names kept where tests read them)

New and renamed roles: `--paper` (was `--bg`), `--ink` (was `--text`), `--teal-*` (was `--brand*`), `--brass-*` (was `--warm*`), `--rule`, `--rule-strong`. Old names stay as aliases during migration, then the aliases go. No raw hex in components.

| Role | Light | Dark (a separate material, not an inversion) |
|---|---|---|
| paper | `oklch(96.5% 0.012 95)` warm off-white | `oklch(17% 0.02 200)` teal-black |
| paper-2 (surface) | `oklch(98.4% 0.008 95)` | `oklch(21% 0.022 200)` |
| ink | `oklch(22% 0.015 80)` warm near-black | `oklch(88% 0.02 90)` dimmed paper |
| ink-muted | `oklch(46% 0.015 80)` | `oklch(70% 0.02 120)` |
| rule | `oklch(86% 0.015 95)` | `oklch(30% 0.03 195)` |
| teal-700 (primary) | `oklch(42% 0.075 215)` | `oklch(78% 0.09 205)` |
| teal-900 (cover) | `oklch(28% 0.055 215)` | `oklch(22% 0.04 205)` |
| brass-500 (foil, rules) | `oklch(68% 0.1 85)` | `oklch(76% 0.11 85)` (dark: brass hairlines carry the structure) |
| brass-text | `oklch(48% 0.09 75)` | `oklch(80% 0.1 85)` |
| positive / attention | green `oklch(48% 0.11 155)` / red-brown `oklch(46% 0.15 30)` | lifted equivalents |

- States get hue **and** shape **and** word: ◐ Held, ✓ Completed, ! Needs code, ↺ Refunded, ■ Blocked (see 6 for how these map to real statuses).
- Contrast: every text pair 4.5:1 and every UI pair 3:1 in light, dark and the `prefers-color-scheme` block; `contrast.test.ts` extended to each new token. Final ratios will be printed on `/design` and appended to this file after tokens land (I will not state numbers before measuring them).
- Grain: SVG `feTurbulence`, 3% light / 4% dark, on paper and the cover only; off under `prefers-reduced-data` and `forced-colors`.

## 5. Spacing, radius, elevation, border, motion

- Space: 4px base: 4 8 12 16 24 32 48 64 96 128.
- Radius: 2 (rows, chips), 4 (inputs, buttons), 10 (passbook card, transfer summary). Nothing else is rounded.
- Elevation: hairline + tone shift + 1px inset highlight. Two shadow tokens only, layered and tinted by the surface colour (`oklch(… / 0.08)`), used on the passbook card and sheets.
- Borders: `--rule` hairline for structure, `--rule-strong` for inputs (3:1), double rule retained as the ledger head, dotted leaders for statement lines.
- Motion: existing tokens stay (120/200/320 ms, 560 for signature moments). Transform and opacity only. Added: `--dur-stamp` 480ms. Reduced motion: each signature motion has a still equivalent (number changes without a roll, step appears without slide, stamp is simply present).

## 6. Grid and layout

- 12 columns ≥1024, 8 columns 640–1023, 4 columns below; gutters 24/20/16px; outer margin `clamp(16px, 5vw, 80px)`; max content 1240px; baseline 4px.
- Top bar 56px: wordmark left, account chip (grouped digits) and theme toggle right. Phone: bottom bar Home, Send, Statement, Add money, with `env(safe-area-inset-bottom)`. Sticky headers sit below the bar; `scroll-padding-top` set.
- Editorial asymmetry: wide serif column (cols 1–7) + narrow notes column (cols 9–12). Cards only for the passbook card and the transfer summary. Everything else is ruled ledger structure.

## 7. Component inventory (states: default, hover, focus-visible, active, disabled, loading, error, success)

Wordmark and monogram (custom "Passbook" in Newsreader, brass terminal on the `k`; SVG monogram → favicon set), Button (primary, secondary, quiet, destructive), `Money`, MoneyInput (large serif field, rupee prefix, live "balance after", insufficient / below minimum / same-account, quick chips), AccountField (grouped digits, paste cleanup, "recently sent to" from real transactions), Passbook card (seeded Guilloche, microprint, foil), BalanceChart (hand-drawn step line, direct labels, crosshair tooltip, table fallback), TransferTimeline (ledger markers, timestamps, live "now", 90 s / 6 min countdowns computed from `createdAt`), OtpInput (6 cells, paste, backspace, shake), StatusMark, StatementTable (month groups, in/out totals, running balance, sticky month heads, dotted leaders), Notice (inline; the wrong-code warning is plain and serious), Skeleton, EmptyState (engraved), Tooltip, Sheet/Modal, ThemeToggle, focus ring (2px brass/teal, 2px offset), `::selection`, scrollbar.

**Honest data notes (no invented features):**
- API statuses are PENDING, PROCESSING, PENDING_VERIFICATION, COMPLETED, FAILED, FLAGGED. Mapping: PROCESSING/PENDING → ◐ Held; PENDING_VERIFICATION → ! Needs code; COMPLETED → ✓; FLAGGED → ↺ Refunded (the UI already treats it so; the account is also blocked, shown as ■ Blocked from the account status, not from a transfer); FAILED → ■ Failed.
- The 90 s and 6 min timers are real server rules (`TransactionService`: a held transfer is cancelled after 90 s; an unentered code cancels after 6 min). The countdown is derived from `createdAt`, so it is accurate but approximate by clock skew; it will say "about".
- "Running balance" in the statement is derived client-side from the current balance and the listed transactions (as `balanceHistory` already does); it is exact only when the full list is loaded. I will label partial lists.
- "Recently sent to" uses real receiver account numbers from the user's transactions. No names invented.
- "Issue date" on the card is `createdAt`. The "holder" is `accountHolderName`.
- The routes stay: the statement lives at `/transactions` (title "Statement").

## 8. Guilloche system

`<Guilloche seed colour density variant />`: seeded PRNG (mulberry32 from a hash of the account number) → parameters of a hypotrochoid rosette, two phase-shifted sine moiré bands and a concentric wave field. Hairline 0.4–0.8px strokes at ≤ 22% contrast. Pure function returns path strings (unit-tested for determinism, distinct seeds ≠ equal paths). Used on: passbook card, start cover, ledger dividers, empty states, 404/error/offline, and the generated OG image (`opengraph-image.tsx`, Next built in, no new dependency). Microprint: SVG `textPath` of "PASSBOOK · PRACTICE BANK · NO REAL MONEY" along card edges and dividers, 5px, 40% opacity. Foil: a brass conic/linear gradient masked to the guilloche lines, moved with `transform` from pointer position (CSS variables set in a `pointermove` rAF, disabled for reduced motion and for touch).

## 9. Page sketches (1440 desktop; mobile collapses to one column)

```
START
┌──────────────────────────────────────────────────────────────┐
│ Passbook ·                                         ◐ theme   │
├────────────────────────────────────────┬─────────────────────┤
│ DEEP TEAL COVER, guilloche field       │  Open an account    │
│ "The bank you can read."  (display)    │  Name ______        │
│ one-line: every transfer is held,      │  Email ______       │
│ checked and explained                  │  [ Open account ]   │
│                                        │  I already have one │
├────────────────────────────────────────┴─────────────────────┤
│ 01  A TRANSFER, LIVE        ledger timeline, press to run    │
│     [Send ₹500] [Send ₹11,000]   ○ Held ○ Checked ○ Arrived  │
│ ───────────────────────────────────────────────────────────  │
│ Rules we check (narrow notes column, offset right)           │
│ footer: practice bank, no real money. Terms · Privacy · Status│
└──────────────────────────────────────────────────────────────┘

ACCOUNT
│ top bar: Passbook      ····  3477 3956 1377 chip   theme      │
│ Good evening style? NO. "Your passbook" (title)               │
│ ┌ PASSBOOK CARD (seeded engraving, foil) ─┐  │ Send           │
│ │ ₹12,480.50                              │  │ Add money      │
│ │ 3477 3956 1377   issued 1 Dec 2026      │  │ Send again ▸   │
│ └─────────────────────────────────────────┘  │ 5566  1122 …   │
│ Balance, last 30 days (chart, direct labels)                  │
│ Recent activity: ledger rows with dotted leaders              │

SEND (focus mode: top bar reduced to wordmark + close)
│                ₹ 500.00   (huge serif input)                  │
│        Balance after: ₹11,980.50      [₹100][₹500][₹1,000]    │
│ To  3477 ____ ____   recently sent: 1122…, 9988…              │
│ Note ______                                                   │
│ review → "₹500 leaves your account now. We check it.          │
│           Then it arrives or comes back."   [ Confirm ]       │

TRANSFER DETAIL  (the star)
│ Your money is being checked.            (display, words)      │
│ ┌ summary card ┐   │ ledger timeline: ✓ Taken · ◐ Checking     │
│ │ ₹500 → 1122… │   │   · ○ Arrives   [now] about 74 s left     │
│ │ 1 Dec, 18:20 │   │ Why we checked: plain-language reasons     │
│ └──────────────┘   │ What happens next: …                      │

CODE            centred column, big six cells, expiry countdown,
                "why we ask", "if the code is wrong" Notice above button
STATEMENT       month groups; sticky month head with In / Out; rows with
                date · description ········· amount · running balance; A4 print CSS
ADD MONEY       3 numbered ledger steps, test-mode Notice, states: waiting, success, mismatch
404/ERROR/OFFLINE  full-bleed engraved field, one sentence, one action
/design         dev-only: tokens, scale, swatches with ratios, every component state
```

## 10. Deliberately not doing

No gradient headlines, glow, glass, blobs; no icon-circle rows, bento, 3-up card grids, testimonials or fake stats; no emoji; no animation library (CSS + Web Animations API only); no chart library; no new runtime dependencies (fonts only, via `next/font`); no backend, API or saga changes; no load-time animation or stagger; no parallax; no light/dark "inversion"; no tracking-heavy eyebrow headings; no repeated "practice bank" notices (once on start, once in the footer).

## 11. Build order and checks

Tokens, fonts, `Money`, global styles, `/design` → Guilloche + passbook card → components → pages (start, account, send, detail, code, statement, add money, error pages), screenshot and self-critique after each → update `check:ui` → full suite (`npm test`, `tsc`, `lint`, `check:ui`, `otp-check`) → after-screenshots and README → report. Commits small, no Claude co-author line (repo rule). Lighthouse 95+ will be measured, not assumed; I'll report real scores and what I could not test (Safari, a real phone, live Razorpay window).

## Questions that need you

1. Approve the conflict table in section 1 (especially removing the sidebar and Plex Mono).
2. Approve Newsreader + IBM Plex Sans, or name a different pair.
3. Statement route: keep `/transactions` (my default) or add `/statement` with a redirect.
