"use client";

import { useEffect, useState } from "react";
import Guilloche from "@/components/Guilloche";
import { Money } from "@/components/Money";
import OtpInput from "@/components/OtpInput";
import PassbookCard from "@/components/PassbookCard";
import StatusMark from "@/components/StatusMark";
import Steps from "@/components/Steps";
import Countdown from "@/components/Countdown";
import { transactionStatus, PAYMENT_STATUS, transactionSteps } from "@/lib/status";
import type { GuillocheVariant } from "@/lib/guilloche";
import s from "./design.module.css";

const SURFACES = ["paper", "surface", "surface-2", "teal-100", "brass-100", "teal-900"] as const;
const COLOURS = ["paper", "surface", "surface-2", "ink", "muted", "rule", "rule-strong", "teal-100", "teal-700", "teal-800", "teal-900", "brass-100", "brass-500", "brass-text", "positive", "attention", "on-deep", "on-deep-muted", "solid", "on-solid"];

/** [foreground, background, minimum ratio, what it is for] */
const PAIRS: [string, string, number, string][] = [
  ["ink", "paper", 4.5, "Body text on the page"],
  ["muted", "paper", 4.5, "Secondary text on the page"],
  ["ink", "surface", 4.5, "Text on a sheet"],
  ["muted", "surface", 4.5, "Secondary text on a sheet"],
  ["teal-700", "paper", 4.5, "Links and focus ring"],
  ["brass-text", "paper", 4.5, "Brass labels"],
  ["positive", "paper", 4.5, "Money in, completed"],
  ["attention", "paper", 4.5, "Problems"],
  ["on-solid", "solid", 4.5, "Primary button label"],
  ["on-deep", "teal-900", 4.5, "Cream on the passbook cover"],
  ["on-deep-muted", "teal-900", 4.5, "Quiet text on the cover"],
  ["rule-strong", "surface", 3, "Field borders"],
  ["brass-500", "teal-900", 3, "Engraved frame on the cover"],
];

/** A token as sRGB 0..1, read through a canvas so any CSS colour syntax (OKLCH included) resolves the same way. */
function resolve(name: string): [number, number, number] | null {
  const el = document.createElement("span");
  el.style.color = `var(--${name})`;
  document.body.appendChild(el);
  const c = getComputedStyle(el).color;
  el.remove();
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = "#000";
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}
const lum = ([r, g, b]: [number, number, number]) => {
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a: [number, number, number], b: [number, number, number]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const pad = (n: number) => String(n).padStart(2, "0");
/** A zone-less local date-time, the shape the services send. */
const localStamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const SCALE = [
  ["Display", "display", "clamp(2.75rem, 1.6rem + 4.6vw, 5rem), Newsreader 400, 1.02"],
  ["Title", "page-title", "clamp(2rem, 1.5rem + 2vw, 3rem), Newsreader 400, 1.08"],
  ["Heading", "", "1.6rem, Newsreader 500"],
  ["Body", "", "1.0625rem, Plex Sans 400, 1.55"],
  ["Small", "", "0.9rem, Plex Sans 400"],
  ["Label", "label", "0.75rem, Plex Sans 600, +0.09em, uppercase"],
];

export default function Styleguide() {
  const [rows, setRows] = useState<{ pair: (typeof PAIRS)[number]; r: number | null }[]>([]);
  const [theme, setTheme] = useState("");
  const [code, setCode] = useState("12");

  useEffect(() => {
    const measure = () => {
      setTheme(document.documentElement.getAttribute("data-theme") ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
      setRows(
        PAIRS.map((pair) => {
          const a = resolve(pair[0]);
          const b = resolve(pair[1]);
          return { pair, r: a && b ? ratio(a, b) : null };
        }),
      );
    };
    measure();
    const obs = new MutationObserver(measure);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  return (
    <main id="main" className={`page ${s.guide}`}>
      <h1 className="page-title">Design system</h1>
      <p className="page-lead">Tokens, type, colour with measured contrast, and each component in its states. This page is for development and is hidden in production. Use the theme button to see the other set.</p>

      <section className={s.sec} aria-labelledby="type-h">
        <h2 id="type-h" className="label">Type</h2>
        {SCALE.map(([name, cls, note]) => (
          <div key={name} className={s.row}>
            <p className={`${cls} ${name === "Heading" ? s.heading : name === "Body" ? "" : ""}`} style={name === "Small" ? { fontSize: "0.9rem" } : undefined}>
              {name === "Label" ? "Account number" : name === "Display" ? "The bank you can read." : "Every transfer is held, checked and explained."}
            </p>
            <p className={s.note}>{note}</p>
          </div>
        ))}
        <div className={s.row}>
          <p className={s.figures}>
            <Money value={12480.5} /> <Money value={11000} sign="-" /> <Money value={0.5} /> <Money value={99999999.99} />
          </p>
          <p className={s.note}>Money: tabular lining figures, small raised rupee sign, lighter paise. Read aloud as words.</p>
        </div>
      </section>

      <section className={s.sec} aria-labelledby="colour-h">
        <h2 id="colour-h" className="label">Colour ({theme})</h2>
        <ul className={s.swatches}>
          {COLOURS.map((c) => (
            <li key={c}>
              <span className={s.chip} style={{ background: `var(--${c})` }} />
              <code>--{c}</code>
            </li>
          ))}
        </ul>
        <table className={s.ratios}>
          <caption className="sr-only">Contrast ratios, measured in the browser</caption>
          <thead>
            <tr>
              <th scope="col">Pair</th>
              <th scope="col">Used for</th>
              <th scope="col" className="r">Ratio</th>
              <th scope="col">Needs</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ pair, r }) => (
              <tr key={pair.join()}>
                <td>
                  <code>{pair[0]}</code> on <code>{pair[1]}</code>
                </td>
                <td>{pair[3]}</td>
                <td className="r">{r === null ? "n/a" : r.toFixed(2) + ":1"}</td>
                <td>
                  {pair[2]}:1 {r !== null && (r >= pair[2] ? "✓ passes" : "! fails")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.note}>Surfaces: {SURFACES.join(", ")}.</p>
      </section>

      <section className={s.sec} aria-labelledby="tok-h">
        <h2 id="tok-h" className="label">Space, radius, elevation</h2>
        <div className={s.tokens}>
          {[4, 8, 12, 16, 24, 32, 48, 64].map((n) => (
            <span key={n} className={s.space} style={{ width: n, height: n }}>
              <span className="sr-only">{n}px</span>
            </span>
          ))}
        </div>
        <div className={s.tokens}>
          {[["2px", "--radius-xs"], ["4px", "--radius"], ["10px", "--radius-lg"]].map(([px, name]) => (
            <span key={name} className={s.radius} style={{ borderRadius: px }}>
              {name}
            </span>
          ))}
          <span className={s.shadow} style={{ boxShadow: "var(--shadow-1)" }}>--shadow-1</span>
          <span className={s.shadow} style={{ boxShadow: "var(--shadow-2)" }}>--shadow-2</span>
        </div>
      </section>

      <section className={s.sec} aria-labelledby="btn-h">
        <h2 id="btn-h" className="label">Buttons (hover and press with a mouse)</h2>
        <div className={s.wrap}>
          <button type="button" className="cta">Primary</button>
          <button type="button" className="cta cta-quiet">Secondary</button>
          <button type="button" className="text-button">Quiet</button>
          <button type="button" className="cta" disabled>Disabled</button>
          <button type="button" className="cta" disabled>Sending…</button>
        </div>
      </section>

      <section className={s.sec} aria-labelledby="stat-h">
        <h2 id="stat-h" className="label">Status: a glyph, a word and a hue</h2>
        <div className={s.wrap}>
          {(["PROCESSING", "PENDING_VERIFICATION", "COMPLETED", "FLAGGED", "FAILED"] as const).map((x) => (
            <StatusMark key={x} info={transactionStatus(x)} />
          ))}
          <StatusMark info={PAYMENT_STATUS.CREATED} />
        </div>
      </section>

      <section className={s.sec} aria-labelledby="notice-h">
        <h2 id="notice-h" className="label">Notices</h2>
        <div className="notice info"><p className="notice-label">Good to know</p><p>If we find this transfer unusual, we will ask for a one-time code first.</p></div>
        <div className="notice good"><p className="notice-label">Your money is back</p><p>The transfer was cancelled and the money went back to your account.</p></div>
        <div className="notice alert"><p className="notice-label">You get one try</p><p>A wrong code cancels this transfer, refunds the money and blocks the account until you contact the bank.</p></div>
      </section>

      <section className={s.sec} aria-labelledby="form-h">
        <h2 id="form-h" className="label">Fields</h2>
        <div className={s.fields}>
          <div className="field"><label htmlFor="g1">Full name</label><input id="g1" placeholder="Default" /></div>
          <div className="field"><label htmlFor="g2">Email</label><input id="g2" aria-invalid="true" defaultValue="name@" /><p className="field-error">Enter an email address like name@example.com.</p></div>
          <div className="field"><label htmlFor="g3">Disabled</label><input id="g3" disabled defaultValue="Locked" /></div>
        </div>
        <OtpInput value={code} onChange={setCode} />
      </section>

      <section className={s.sec} aria-labelledby="tl-h">
        <h2 id="tl-h" className="label">Timeline and countdown</h2>
        <Steps steps={transactionSteps("PENDING_VERIFICATION")} live />
        <Countdown since={localStamp(Date.now() - 60_000)} seconds={300} label="The code works for" expired="The code has expired." />
      </section>

      <section className={s.sec} aria-labelledby="card-h">
        <h2 id="card-h" className="label">Passbook card (move the pointer over it)</h2>
        <PassbookCard number="347739561377" holder="Asha Rao" kind="Savings account" balance={12480.5} issued="2026-12-01T10:00:00" statusLabel="Active" uid="guide">
          <button type="button" className="btn">Send</button>
          <button type="button" className="btn cta-quiet">Add money</button>
        </PassbookCard>
      </section>

      <section className={s.sec} aria-labelledby="eng-h">
        <h2 id="eng-h" className="label">Engraving: each seed prints its own</h2>
        <div className={s.engr}>
          {(["rosette", "waves", "band", "moire"] as GuillocheVariant[]).flatMap((v) =>
            ["347739561377", "998877665544"].map((seed) => (
              <figure key={v + seed}>
                <div className={s.plate}>
                  <Guilloche variant={v} seed={seed} />
                </div>
                <figcaption>{v} · {seed.slice(-4)}</figcaption>
              </figure>
            )),
          )}
        </div>
      </section>
    </main>
  );
}
