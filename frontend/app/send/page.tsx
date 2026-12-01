"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import Skeleton from "@/components/Skeleton";
import { api, describeError } from "@/lib/api";
import { digitsOnly, formatMoney, groupAccount, parseAmount } from "@/lib/money";
import type { Account } from "@/lib/types";
import s from "./Send.module.css";

/** Transfers above this share of the balance ask for a one-time code. Only the behaviour shows, never the number. */
const CODE_SHARE = 0.9;

/** Digits and one dot, at most two decimals. Typing "5." stays "5." until the paise arrive. */
function cleanAmount(raw: string): string {
  const [whole, ...rest] = raw.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

function SendForm({ account }: { account: Account }) {
  const router = useRouter();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [seen, setSeen] = useState<{ to: boolean; amount: boolean }>({ to: false, amount: false });
  const [step, setStep] = useState<"form" | "review">("form");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const ids = { to: useId(), amount: useId(), note: useId() };

  const blocked = account.status !== "ACTIVE";
  const value = parseAmount(amount.replace(/\.$/, ""));
  const receiver = digitsOnly(to);

  // The account number is regrouped on every keystroke; put the caret back after the same digit it was after.
  useLayoutEffect(() => {
    const el = toRef.current;
    if (el && caret.current !== null && document.activeElement === el) {
      let seenDigits = 0;
      let pos = 0;
      while (pos < to.length && seenDigits < caret.current) if (/\d/.test(to[pos++])) seenDigits++;
      el.setSelectionRange(pos, pos);
    }
    caret.current = null;
  }, [to]);

  useEffect(() => {
    if (step === "review") headRef.current?.focus();
  }, [step]);
  useEffect(() => {
    if (formError) alertRef.current?.focus();
  }, [formError]);

  // What is wrong right now. Own-account and over-balance show at once; the rest wait until the field was left or Review was pressed.
  const toProblem =
    receiver.length === 12 && receiver === account.accountNumber
      ? "That is your own account. Enter someone else's."
      : receiver.length > 0 && receiver.length < 12
        ? "An account number has 12 digits."
        : receiver.length === 0
          ? "Enter the 12-digit account number of the person you are paying."
          : null;
  const toNow = receiver.length === 12 && receiver === account.accountNumber;
  const amountProblem =
    value === null
      ? amount === ""
        ? "Enter the amount to send."
        : "Enter an amount above zero, with at most two decimals."
      : value >= account.balance
        ? `You have ${formatMoney(account.balance)}. The amount must be less than that.`
        : null;
  const amountNow = value !== null && value >= account.balance;
  const toError = toProblem && (seen.to || toNow) ? toProblem : null;
  const amountError = amountProblem && (seen.amount || amountNow) ? amountProblem : null;

  const review = (e: React.FormEvent) => {
    e.preventDefault();
    setSeen({ to: true, amount: true });
    setFormError(null);
    if (toProblem || amountProblem) {
      (toProblem ? toRef.current : document.getElementById(ids.amount))?.focus();
      return;
    }
    setStep("review");
  };

  const send = async () => {
    if (value === null || busy) return;
    setBusy(true);
    setFormError(null);
    try {
      const tx = await api.transfer({ senderAccountNumber: account.accountNumber, receiverAccountNumber: receiver, amount: value, description: note.trim() });
      router.push(`/transactions/${tx.id}`);
    } catch (err) {
      setFormError(
        describeError(err, {
          0: "We could not reach the bank. Check your internet connection and try again. No money was sent.",
          404: "We could not find an account with that number. Check the digits with the person you are paying.",
          400: "The transfer could not be made. Your balance may be too low, or an account may be unavailable. Check the details and try again.",
        }),
      );
      setBusy(false);
      setStep("form");
    }
  };

  if (blocked)
    return (
      <div className="notice alert" role="alert">
        <p className="notice-label">This account is blocked</p>
        <p>You cannot send money from a blocked account. Contact the bank to open it again.</p>
      </div>
    );

  if (account.balance < 0.02)
    return (
      <div className="notice" role="status">
        <p className="notice-label">Nothing to send yet</p>
        <p>
          The balance is {formatMoney(account.balance)}. <Link href="/add-money">Add money</Link> first.
        </p>
      </div>
    );

  if (step === "review" && value !== null) {
    const after = account.balance - value;
    const needsCode = value > account.balance * CODE_SHARE;
    return (
      <section className={s.review} aria-labelledby="review-h" style={{ marginTop: 28 }}>
        <h2 id="review-h" tabIndex={-1} ref={headRef}>
          Check before you send
        </h2>
        <p className={s.big}>{formatMoney(value)}</p>
        <dl className="facts">
          <div>
            <dt>From</dt>
            <dd className="mono">{groupAccount(account.accountNumber)} (you)</dd>
          </div>
          <div>
            <dt>To</dt>
            <dd className="mono">{groupAccount(receiver)}</dd>
          </div>
          {note.trim() && (
            <div>
              <dt>Note</dt>
              <dd>{note.trim()}</dd>
            </div>
          )}
          <div>
            <dt>Balance after</dt>
            <dd className="mono">{formatMoney(after)}</dd>
          </div>
        </dl>
        <p className={`${s.after}${needsCode ? " " + s.warn : ""}`}>
          {needsCode
            ? `This is a large part of your balance, so you will probably be asked for a one-time code before it goes through. A wrong code cancels the transfer, refunds the money and blocks this account until you contact the bank.`
            : "The amount leaves your balance now. If we find the transfer unusual, you will be asked for a one-time code."}
        </p>
        <p className="muted" style={{ marginTop: 8, fontSize: "0.9375rem" }}>
          Once the money reaches the receiver, it cannot be taken back.
        </p>
        <div className="actions">
          <button type="button" className={`cta ${s["cta-full"]}`} onClick={send} disabled={busy}>
            {busy ? "Sending…" : `Send ${formatMoney(value)}`}
          </button>
          <button type="button" className="text-button" onClick={() => setStep("form")} disabled={busy}>
            Edit
          </button>
        </div>
      </section>
    );
  }

  return (
    <form className="form" onSubmit={review} noValidate style={{ marginTop: 0 }}>
      <dl className={s.from}>
        <div>
          <dt>From</dt>
          <dd className={s.digits}>{groupAccount(account.accountNumber)}</dd>
        </div>
        <div>
          <dt>Available</dt>
          <dd className={s.digits}>{formatMoney(account.balance)}</dd>
        </div>
      </dl>

      {formError && (
        <div className="notice alert" role="alert" tabIndex={-1} ref={alertRef} style={{ marginTop: 0 }}>
          <p className="notice-label">Not sent</p>
          <p>{formError}</p>
        </div>
      )}

      <div className="field">
        <label htmlFor={ids.to}>Send to account number</label>
        <input
          id={ids.to}
          ref={toRef}
          className={s.digits}
          inputMode="numeric"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="0000 0000 0000"
          value={to}
          aria-invalid={toError ? true : undefined}
          aria-describedby={`${ids.to}-hint${toError ? ` ${ids.to}-error` : ""}`}
          onChange={(e) => {
            const raw = e.target.value;
            const before = digitsOnly(raw.slice(0, e.target.selectionStart ?? raw.length)).length;
            caret.current = Math.min(before, 12);
            setTo(groupAccount(digitsOnly(raw).slice(0, 12)));
          }}
          onBlur={() => receiver && setSeen((v) => ({ ...v, to: true }))}
        />
        <p className="field-hint" id={`${ids.to}-hint`}>
          {receiver.length === 12 ? "12 of 12 digits" : `${receiver.length} of 12 digits`}. Paste works.
        </p>
        {toError && (
          <p className="field-error" id={`${ids.to}-error`} role="alert">
            {toError}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor={ids.amount}>Amount</label>
        <div className="amount-input">
          <span aria-hidden="true">₹</span>
          <input
            id={ids.amount}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="0.00"
            value={amount}
            aria-invalid={amountError ? true : undefined}
            aria-describedby={`${ids.amount}-hint${amountError ? ` ${ids.amount}-error` : ""}`}
            onChange={(e) => setAmount(cleanAmount(e.target.value))}
            onBlur={() => amount && setSeen((v) => ({ ...v, amount: true }))}
          />
        </div>
        <div className={`field-hint ${s.sum}`} id={`${ids.amount}-hint`}>
          {value !== null && value < account.balance ? (
            <>
              <span>
                Balance after <b>{formatMoney(account.balance - value)}</b>
              </span>
              {value > account.balance * CODE_SHARE && <span className={s["heads-up"]}>Large amount: may need a code</span>}
            </>
          ) : (
            <span>Less than {formatMoney(account.balance)}</span>
          )}
        </div>
        {amountError && (
          <p className="field-error" id={`${ids.amount}-error`} role="alert">
            {amountError}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor={ids.note}>Note (optional)</label>
        <input id={ids.note} maxLength={200} value={note} enterKeyHint="done" onChange={(e) => setNote(e.target.value)} aria-describedby={`${ids.note}-hint`} />
        <p className="field-hint" id={`${ids.note}-hint`}>
          Shown to both of you in the statement.
        </p>
      </div>

      <div className="actions" style={{ marginTop: 0 }}>
        <button type="submit" className={`cta ${s["cta-full"]}`}>
          Review transfer
        </button>
      </div>
    </form>
  );
}

export default function SendPage() {
  return (
    <main className="page page-narrow">
      <PageTitle className="page-title">Send money</PageTitle>
      <p className="page-lead">To any account in this bank.</p>
      <div style={{ marginTop: 8 }}>
        <RequireAccount
          fallback={
            <div role="status" aria-label="Loading">
              <Skeleton h={66} mt={20} />
              <Skeleton h={100} mt={20} />
              <Skeleton h={100} mt={20} />
              <Skeleton h={100} mt={20} />
            </div>
          }
        >
          {(a) => <SendForm account={a} />}
        </RequireAccount>
      </div>
    </main>
  );
}
