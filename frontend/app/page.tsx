"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BalanceChart from "@/components/BalanceChart";
import DemoNotice from "@/components/DemoNotice";
import Field from "@/components/Field";
import Guilloche, { Microprint } from "@/components/Guilloche";
import { Money } from "@/components/Money";
import Select from "@/components/Select";
import Steps from "@/components/Steps";
import TransferDemo from "@/components/landing/TransferDemo";
import { tryDemo } from "@/components/DemoNotice";
import { useDemo } from "@/lib/demoMode";
import { glideToElement } from "@/lib/glide";
import { CHECK_REASONS } from "@/lib/transferCopy";
import { api, describeError } from "@/lib/api";
import { digitsOnly, groupAccount, isAccountNumber, parseAmount } from "@/lib/money";
import { useSession } from "@/lib/session";
import { transactionSteps } from "@/lib/status";
import type { AccountType } from "@/lib/types";
import s from "./page.module.css";

const TYPES: { value: AccountType; label: string }[] = [
  { value: "SAVINGS", label: "Savings" },
  { value: "CURRENT", label: "Current" },
  { value: "FIXED_DEPOSIT", label: "Fixed deposit" },
];

function OpenAccount() {
  const router = useRouter();
  const { open } = useSession();
  const [f, setF] = useState({ name: "", email: "", phone: "", type: "SAVINGS" as AccountType, deposit: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof f, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const deposit = parseAmount(f.deposit);
    const next: typeof errors = {};
    if (!f.name.trim()) next.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) next.email = "Enter an email address like name@example.com.";
    if (digitsOnly(f.phone).length < 7) next.phone = "Enter a phone number.";
    if (deposit === null) next.deposit = "Enter an amount above zero, with at most two decimals.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length || deposit === null) return;

    setBusy(true);
    try {
      const account = await api.createAccount({ accountHolderName: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), accountType: f.type, initialDeposit: deposit });
      await open(account.accountNumber);
      router.push("/account");
    } catch (err) {
      setFormError(describeError(err, { 409: "An account with that email already exists. Use another email, or open it with its account number." }));
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate aria-label="Open an account">
      <Field label="Full name" value={f.name} onChange={set("name")} error={errors.name} autoComplete="name" />
      <div className="form-row two">
        <Field label="Email" type="email" value={f.email} onChange={set("email")} error={errors.email} autoComplete="email" />
        <Field label="Phone" type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} error={errors.phone} autoComplete="tel" />
      </div>
      <div className="form-row two">
        <Select label="Account type" value={f.type} onChange={(v) => setF({ ...f, type: v as AccountType })} options={TYPES} disabled={busy} />
        <Field label="First deposit" prefix="₹" inputMode="decimal" value={f.deposit} onChange={set("deposit")} error={errors.deposit} hint="Practice money, nothing real." />
      </div>
      {formError && (
        <div className="notice alert" role="alert">
          <p className="notice-label">Could not open the account</p>
          <p>{formError}</p>
        </div>
      )}
      <button type="submit" className="btn btn-block" disabled={busy}>
        {busy ? "Opening…" : "Open account"}
      </button>
    </form>
  );
}

function FindAccount() {
  const router = useRouter();
  const { open } = useSession();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = digitsOnly(value);
    if (!isAccountNumber(n)) return setError("An account number has 12 digits.");
    setError(null);
    setBusy(true);
    try {
      await open(n);
      router.push("/account");
    } catch (err) {
      setError(describeError(err, { 404: "No account has that number.", 500: "No account has that number." }));
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate aria-label="Open an existing account">
      <Field
        label="Account number"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0000 0000 0000"
        value={value}
        onChange={(e) => setValue(groupAccount(digitsOnly(e.target.value).slice(0, 12)))}
        error={error}
        hint="The 12 digits shown on your account page."
      />
      <button type="submit" className="btn btn-block" disabled={busy}>
        {busy ? "Opening…" : "Open my account"}
      </button>
    </form>
  );
}

const LEDGER = [
  { label: "Balance before", value: 12480.5, sign: "none" as const },
  { label: "Set aside for account ending 5566", value: 500, sign: "-" as const },
  { label: "Left to spend", value: 11980.5, sign: "none" as const, total: true },
];

const REFUND_STEPS = transactionSteps("FLAGGED", "The code was wrong, so the transfer was cancelled.");

const TOPUPS = [
  { at: "2026-11-02T10:00:00", balance: 2000 },
  { at: "2026-11-09T18:30:00", balance: 1450 },
  { at: "2026-11-16T09:10:00", balance: 6450 },
  { at: "2026-11-21T13:45:00", balance: 5200 },
  { at: "2026-11-28T11:20:00", balance: 12480.5 },
];

/** A ruled band of engraved line-work between sections. */
function Rule({ seed }: { seed: string }) {
  return (
    <div className={s.rule} aria-hidden="true">
      <Guilloche variant="moire" seed={seed} density={0.7} />
    </div>
  );
}

export default function Home() {
  const { state } = useSession();
  const demo = useDemo();
  const [tab, setTab] = useState<"open" | "find">("open");
  const formRef = useRef<HTMLDivElement>(null);

  // The closing button brings the visitor back to the form, on the right tab, ready to type.
  const goToForm = (next: "open" | "find", e: React.MouseEvent) => {
    setTab(next);
    const box = formRef.current;
    if (!box) return;
    if (e.detail === 0) box.scrollIntoView({ block: "center" }); // a keyboard click moves at once
    else glideToElement(box, "center");
    requestAnimationFrame(() => box.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true }));
  };

  return (
    <main id="main" className={s.home}>
      <section className={`on-deep ${s.cover}`} aria-labelledby="home-h">
        <div className={s.art} aria-hidden="true">
          <Guilloche variant="band" seed="passbook-cover" />
          <Guilloche variant="rosette" seed="passbook-cover" />
          <Microprint id="cover-mp" className={s.microprint} />
        </div>
        <div className={s.coverInner}>
          <TransferDemo>
            <h1 id="home-h" className={s.title}>
              The bank you can read.
            </h1>
            <p className={s.sub}>Every transfer is held, checked and explained. Open an account, send some money and watch exactly what happens to it, step by step.</p>
          </TransferDemo>
        </div>
      </section>

      <div className={s.body}>
        <DemoNotice />
        <section className={`grid ${s.open}`} id="open" aria-labelledby="open-h">
          <div className={s.openWords}>
            <h2 id="open-h" className={s.h2}>
              {tab === "open" ? "Open an account" : "Open your account with its number"}
            </h2>
            <p className={s.muted}>You need your name, an email, a phone number and a first deposit. It takes about a minute.</p>
            <p className={s.honest}>Passbook is a practice bank. The deposit is pretend money and nothing real is ever moved.</p>
          </div>
          <div className={s.form} ref={formRef}>
            {state.phase === "ready" && (
              <p className={s.resume} role="status">
                Open on this browser: <strong>{state.account.accountHolderName}</strong>, <span className="num">{groupAccount(state.account.accountNumber)}</span>. <Link href="/account">Go to your account</Link>
              </p>
            )}
            <div className="tabs" role="group" aria-label="Choose">
              <button type="button" aria-pressed={tab === "open"} onClick={() => setTab("open")}>
                I am new
              </button>
              <button type="button" aria-pressed={tab === "find"} onClick={() => setTab("find")}>
                I have an account
              </button>
            </div>
            {tab === "open" ? <OpenAccount /> : <FindAccount />}
          </div>
        </section>

        <Rule seed="rule-1" />

        <section className={`grid ${s.point}`} aria-labelledby="held-h">
          <div className={s.pointWords}>
            <h2 id="held-h" className={s.h2}>
              Your money is set aside first, then checked.
            </h2>
            <p>When you send money, it leaves your balance straight away and is held while we check the transfer. It cannot be spent twice, even if you press send twice. Most transfers pass the check in a few seconds.</p>
          </div>
          <figure className={s.ledgerFig} aria-label="Example of money set aside">
            <figcaption className="label">Example</figcaption>
            <dl className={s.ledger}>
              {LEDGER.map((r) => (
                <div key={r.label} className={r.total ? s.total : undefined}>
                  <dt>{r.label}</dt>
                  <dd>
                    <Money value={r.value} sign={r.sign} />
                  </dd>
                </div>
              ))}
            </dl>
          </figure>
        </section>

        <section className={`grid ${s.point} ${s.flip}`} aria-labelledby="rules-h">
          <div className={s.pointWords}>
            <h2 id="rules-h" className={s.h2}>
              When we ask for a code
            </h2>
            <p>Before money leaves your account we check the transfer. Most go straight through. If one looks unusual, we ask for a one-time code first, for example when there are:</p>
            <ul className={s.rules}>
              {CHECK_REASONS.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p>Enter the code and the transfer goes through. If the code is wrong, the transfer is cancelled, your money comes back and the account is blocked until you contact the bank.</p>
          </div>
          <figure className={s.stepsFig} aria-label="Example of a transfer cancelled after a wrong code">
            <figcaption className="label">Example: a wrong code</figcaption>
            <Steps steps={REFUND_STEPS} />
          </figure>
        </section>

        <Rule seed="rule-2" />

        <section className={`grid ${s.point} ${s.wide}`} aria-labelledby="add-h">
          <div className={s.chartFig}>
            <p className="label">Example</p>
            <BalanceChart points={TOPUPS} title="Balance in November" height={140} />
          </div>
          <div className={s.pointWords}>
            <h2 id="add-h" className={s.h2}>
              Add money through our payment partner
            </h2>
            <p>Pay in a secure window from our payment partner. The money shows on your balance a moment after you pay, and every payment is listed with how it went.</p>
            <div className={s.closeActions}>
              <button type="button" className="cta" onClick={(e) => goToForm("open", e)}>
                Open an account
              </button>
              <button type="button" className="text-button" onClick={(e) => goToForm("find", e)}>
                I have an account
              </button>
              {!demo && (
                <button type="button" className="text-button" onClick={tryDemo}>
                  Try the demo
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
