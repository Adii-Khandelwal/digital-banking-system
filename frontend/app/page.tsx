"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import Field from "@/components/Field";
import Guilloche from "@/components/Guilloche";
import LogoMark from "@/components/LogoMark";
import Steps from "@/components/Steps";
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
        <div className="field">
          <label htmlFor="type">Account type</label>
          <select id="type" value={f.type} onChange={set("type")}>
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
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

const SAMPLE_STEPS = transactionSteps("PENDING_VERIFICATION");

export default function Home() {
  const { state } = useSession();
  const [tab, setTab] = useState<"open" | "find">("open");

  return (
    <main className={`page ${s.home}`}>
      <section className={`brand-panel fade-in ${s.hero}`} aria-labelledby="home-h">
        <Guilloche variant="band" />
        <Guilloche variant="rosette" />
        <p className={s.word}>
          <LogoMark size={26} />
          <span>Passbook</span>
        </p>
        <h1 id="home-h" className={s.title}>
          Open an account, add money and send it to anyone with an account number.
        </h1>
        <p className={s.lead}>It takes a minute. This is a practice bank, so no real money is used.</p>
      </section>

      <figure className={`${s.example} list-enter`} aria-label="Example of a transfer">
          <figcaption className={s.exampleHead}>
            <span className={s.tag}>Example, not a real account</span>
            <span className={s.balance}>
              ₹12,480<span className={s.paise}>.50</span>
            </span>
            <span className={s.balanceNote}>Balance after the transfer below</span>
          </figcaption>
          <div className={s.to}>
            <Avatar digits="5566" size={36} />
            <span>
              Sending <strong className="num">₹11,000</strong> to account ending <span className="mono">5566</span>
            </span>
          </div>
          <Steps steps={SAMPLE_STEPS} />
      </figure>

      <div className={`card ${s.form} fade-in`}>
        {state.phase === "ready" && (
          <p className={s.resume} role="status">
            Open on this browser: <strong>{state.account.accountHolderName}</strong>, <span className="mono">{groupAccount(state.account.accountNumber)}</span>. <Link href="/account">Go to your account</Link>
          </p>
        )}
        <h2 className={s.formTitle}>{tab === "open" ? "Open your account" : "Open your account with its number"}</h2>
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

      <section className={s.rules} aria-labelledby="rules-h">
        <h2 id="rules-h">When we ask for a code</h2>
        <p>Before money leaves your account we check the transfer. Most go straight through. If one looks unusual, we ask for a one-time code first, for example when there are:</p>
        <ul>
          <li>Many transfers in a short time</li>
          <li>An amount far above what you usually send</li>
          <li>A transfer of nearly all of your balance</li>
        </ul>
        <p>Enter the code and the transfer goes through. If the code is wrong, the transfer is cancelled, your money comes back and the account is blocked until you contact the bank.</p>
      </section>
    </main>
  );
}
