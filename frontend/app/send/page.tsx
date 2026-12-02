"use client";

import Link from "next/link";
import { Suspense, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Avatar from "@/components/Avatar";
import EmptyArt from "@/components/EmptyArt";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import Skeleton from "@/components/Skeleton";
import { api, describeError } from "@/lib/api";
import { digitsOnly, formatMoney, groupAccount, parseAmount } from "@/lib/money";
import type { Account, Transaction } from "@/lib/types";
import s from "./Send.module.css";

/** Transfers above this share of the balance ask for a one-time code. Only the behaviour shows, never the number. */
const CODE_SHARE = 0.9;

/** Digits and one dot, at most two decimals. Typing "5." stays "5." until the paise arrive. */
function cleanAmount(raw: string): string {
  const [whole, ...rest] = raw.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

const ending = (n: string) => `Account ending ${n.slice(-4)}`;

/** People this account paid before, newest first, so a repeat payment is one tap. */
function recentRecipients(txs: Transaction[], me: string): string[] {
  const seen = new Set<string>();
  return [...txs]
    .filter((t) => t.senderAccountNumber === me && t.receiverAccountNumber !== me)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .map((t) => t.receiverAccountNumber)
    .filter((n) => !seen.has(n) && !!seen.add(n))
    .slice(0, 4);
}

function SendForm({ account, initialTo }: { account: Account; initialTo: string }) {
  const router = useRouter();
  const [to, setTo] = useState(() => groupAccount(digitsOnly(initialTo).slice(0, 12)));
  const [recent, setRecent] = useState<string[]>([]);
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
  const amountRef = useRef<HTMLInputElement>(null);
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

  // The list of recent people is a bonus: if it cannot load, the form works without it.
  useEffect(() => {
    let live = true;
    api
      .getTransactions(account.accountNumber)
      .then((txs) => live && setRecent(recentRecipients(txs, account.accountNumber)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [account.accountNumber]);

  // Arriving with a full recipient (from the home page or a repeat payment): go straight to the amount.
  const prefilled = useRef(digitsOnly(initialTo).length === 12);
  useEffect(() => {
    if (prefilled.current) amountRef.current?.focus();
  }, []);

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
      (toProblem ? toRef.current : amountRef.current)?.focus();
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
      <div className="notice alert fade-in" role="alert">
        <p className="notice-label">Sending is paused</p>
        <p>
          This account is blocked, so it cannot send money right now. Your balance of {formatMoney(account.balance)} has not changed. Contact the bank and they will open the account again.
        </p>
      </div>
    );

  if (account.balance < 0.02)
    return (
      <div className="empty-state fade-in" role="status">
        <EmptyArt kind="topups" />
        <p className="empty-state-title">There is no money to send yet</p>
        <p>Your balance is {formatMoney(account.balance)}. Add some money, then come back.</p>
        <div className="actions">
          <Link href="/add-money" className="cta">
            Add money
          </Link>
        </div>
      </div>
    );

  if (step === "review" && value !== null) {
    const after = account.balance - value;
    const needsCode = value > account.balance * CODE_SHARE;
    return (
      <section className={`${s.receipt} fade-in`} aria-labelledby="review-h">
        <div className={s.receiptTop}>
          <h2 id="review-h" tabIndex={-1} ref={headRef} className={s.receiptLabel}>
            Check before you send
          </h2>
          <p className={s.big}>{formatMoney(value)}</p>
        </div>
        <div className={s.tear} aria-hidden="true" />
        <dl className={s.rows}>
          <div>
            <dt>To</dt>
            <dd className={s.person}>
              <Avatar digits={receiver} size={36} />
              <span>
                <b>{ending(receiver)}</b>
                <span className={`${s.digits} ${s.sub}`}>{groupAccount(receiver)}</span>
              </span>
            </dd>
          </div>
          <div>
            <dt>From</dt>
            <dd className={s.person}>
              <Avatar digits={account.accountNumber} size={36} />
              <span>
                <b>{ending(account.accountNumber)} (you)</b>
                <span className={`${s.digits} ${s.sub}`}>{groupAccount(account.accountNumber)}</span>
              </span>
            </dd>
          </div>
          {note.trim() && (
            <div>
              <dt>Note</dt>
              <dd>{note.trim()}</dd>
            </div>
          )}
          <div>
            <dt>Left in your account</dt>
            <dd className={s.digits}>{formatMoney(after)}</dd>
          </div>
        </dl>
        <div className={`notice ${needsCode ? "alert" : "info"} ${s.noticeIn}`}>
          <p className="notice-label">{needsCode ? "You may be asked for a code" : "Good to know"}</p>
          <p>
            {needsCode
              ? "This is a large part of your balance, so we will probably ask for a one-time code. A wrong code cancels the transfer, refunds the money and blocks this account until you contact the bank."
              : "If we find this transfer unusual, we will ask for a one-time code first. Once the money reaches the other person, it cannot be taken back."}
          </p>
        </div>
        <div className={s.receiptActions}>
          <button type="button" className="cta btn-block" onClick={send} disabled={busy}>
            {busy ? "Sending…" : `Send ${formatMoney(value)}`}
          </button>
          <button type="button" className="text-button" onClick={() => setStep("form")} disabled={busy}>
            Change something
          </button>
        </div>
      </section>
    );
  }

  const complete = receiver.length === 12 && !toNow;
  return (
    <form className={`${s.form} fade-in`} onSubmit={review} noValidate>
      <div className={s.from}>
        <Avatar digits={account.accountNumber} size={40} />
        <div>
          <p className={s.fromLabel}>Paying from {ending(account.accountNumber)}</p>
          <p className={s.avail}>{formatMoney(account.balance)} available</p>
        </div>
      </div>

      {formError && (
        <div className="notice alert" role="alert" tabIndex={-1} ref={alertRef} style={{ marginTop: 0 }}>
          <p className="notice-label">Not sent</p>
          <p>{formError}</p>
        </div>
      )}

      <div className={`${s.card} card`}>
        {recent.length > 0 && (
          <div className={s.again} role="group" aria-labelledby={`${ids.to}-again`}>
            <p className={s.groupLabel} id={`${ids.to}-again`}>
              Send again
            </p>
            <ul className={s.people}>
              {recent.map((n) => (
                <li key={n}>
                  <button type="button" className={s.person_btn} aria-pressed={n === receiver} onClick={() => setTo(groupAccount(n))}>
                    <Avatar digits={n} size={36} />
                    <span>{ending(n)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="field">
          <label htmlFor={ids.to}>Account number of the person you are paying</label>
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
          <p className={`field-hint ${s.who}`} id={`${ids.to}-hint`}>
            {complete ? (
              <>
                <Avatar digits={receiver} size={24} />
                <span>{ending(receiver)}</span>
              </>
            ) : (
              `${receiver.length} of 12 digits. You can paste the number.`
            )}
          </p>
          {toError && (
            <p className="field-error" id={`${ids.to}-error`} role="alert">
              {toError}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor={ids.amount}>Amount</label>
          <div className={s.amountBox}>
            <span aria-hidden="true">₹</span>
            <input
              id={ids.amount}
              ref={amountRef}
              className={s.amountInput}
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
          <p className={`field-hint ${s.sum}`} id={`${ids.amount}-hint`} aria-live="polite">
            {value !== null && value < account.balance ? (
              <>
                You will have <b>{formatMoney(account.balance - value)}</b> left
                {value > account.balance * CODE_SHARE && <span className={s.headsUp}> This is a large amount, so we may ask for a code.</span>}
              </>
            ) : (
              <>
                You have <b>{formatMoney(account.balance)}</b> to send
              </>
            )}
          </p>
          {amountError && (
            <p className="field-error" id={`${ids.amount}-error`} role="alert">
              {amountError}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor={ids.note}>Note (optional)</label>
          <input id={ids.note} maxLength={200} value={note} enterKeyHint="done" placeholder="What is it for?" onChange={(e) => setNote(e.target.value)} aria-describedby={`${ids.note}-hint`} />
          <p className="field-hint" id={`${ids.note}-hint`}>
            Both of you will see this in your statements.
          </p>
        </div>
      </div>

      <button type="submit" className="cta btn-block">
        {value !== null && value < account.balance ? `Review ${formatMoney(value)}` : "Review transfer"}
      </button>
    </form>
  );
}

function SendWithParams() {
  const to = useSearchParams().get("to") ?? "";
  return <RequireAccount fallback={<SendSkeleton />}>{(a) => <SendForm account={a} initialTo={to} />}</RequireAccount>;
}

function SendSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton h={56} mt={20} />
      <Skeleton h={340} mt={20} />
      <Skeleton h={52} mt={20} />
    </div>
  );
}

export default function SendPage() {
  return (
    <main className="page page-narrow">
      <PageTitle className="page-title">Send money</PageTitle>
      <p className="page-lead">To any account in this bank. You will check everything before it goes.</p>
      <div style={{ marginTop: 8 }}>
        <Suspense fallback={<SendSkeleton />}>
          <SendWithParams />
        </Suspense>
      </div>
    </main>
  );
}
