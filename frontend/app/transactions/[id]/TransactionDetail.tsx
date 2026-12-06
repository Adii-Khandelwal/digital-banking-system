"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import Countdown from "@/components/Countdown";
import EmptyArt from "@/components/EmptyArt";
import Guilloche, { Microprint } from "@/components/Guilloche";
import { Money } from "@/components/Money";
import OtpInput from "@/components/OtpInput";
import RequireAccount from "@/components/RequireAccount";
import Skeleton from "@/components/Skeleton";
import StatusMark from "@/components/StatusMark";
import Steps from "@/components/Steps";
import { directionOf, shortDateTime } from "@/components/TransactionRow";
import { api, ApiError, describeError } from "@/lib/api";
import { formatDateTime, formatMoney, groupAccount } from "@/lib/money";
import { isCompleteOtp, OTP_LENGTH } from "@/lib/otp";
import { useSession } from "@/lib/session";
import { transactionStatus, transactionSteps, type Step } from "@/lib/status";
import { CHECK_REASONS, CODE_SECONDS, HOLD_SECONDS, headline, nextLine } from "@/lib/transferCopy";
import type { Account, Transaction } from "@/lib/types";
import CodeModal from "@/components/CodeModal";
import { useDemo } from "@/lib/demoMode";
import { usePoll } from "@/lib/usePoll";
import s from "./Transaction.module.css";

// The code is shown on screen in the demo, and in development builds whose backend exposes it (NEXT_PUBLIC_DEV_OTP).
const DEV_CODE = process.env.NEXT_PUBLIC_DEV_OTP === "true";

function Verify({ tx, onDone }: { tx: Transaction; onDone: (t: Transaction) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const SHOW_CODE = useDemo() || DEV_CODE;
  const [otp, setOtp] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [shake, setShake] = useState(0);
  const errId = useId();
  useEffect(() => {
    if (!SHOW_CODE) return;
    let live = true;
    void api.devOtp(tx.id).then((c) => {
      if (live && c) {
        setOtp(c);
        setShowCode(true);
      }
    });
    return () => {
      live = false;
    };
  }, [tx.id, SHOW_CODE]);
  const complete = isCompleteOtp(code);
  const money = formatMoney(tx.amount);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complete) {
      setShake((n) => n + 1);
      return setError(`Enter all ${OTP_LENGTH} digits.`);
    }
    setBusy(true);
    setError(null);
    try {
      onDone(await api.verifyOtp(tx.id, code));
    } catch (err) {
      setError(describeError(err, { 0: "We could not reach the bank. Check your internet connection and try again. Your code has not been used.", 409: "This transfer is no longer waiting for a code.", 400: "We could not check the code. Try again in a moment." }));
      setBusy(false);
      setShake((n) => n + 1);
    }
  };

  return (
    <section className={`${s.verify} fade-in`} aria-labelledby="otp-h">
      <p className="label">One-time code</p>
      <h2 id="otp-h" className={s.verifyTitle}>
        Enter your code to send {money}
      </h2>
      <p className={s.hint}>
        We sent you a {OTP_LENGTH}-digit code because this transfer looked unusual. It is how we know it is you. It works for 5 minutes.
      </p>
      <Countdown since={tx.createdAt} seconds={CODE_SECONDS} label="The code works for" expired="The code has expired. This transfer will be cancelled and your money returned." />
      <form onSubmit={submit} noValidate>
        <div className={s.codeRow}>
          <OtpInput value={code} onChange={setCode} invalid={!!error} disabled={busy} describedBy={error ? errId : undefined} shake={shake} />
          <p className={s.count} aria-live="polite">
            {code.length} of {OTP_LENGTH} digits
          </p>
          {error && (
            <p className={s.error} id={errId} role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="notice alert">
          <p className="notice-label">You get one try</p>
          <p>A wrong code cancels this transfer, refunds {money} to your account and blocks the account until you contact the bank. Compare the digits with the message before you confirm.</p>
        </div>
        <div className={s.verifyActions}>
          <button type="submit" className="cta btn-block" disabled={busy || !complete}>
            {busy ? "Checking…" : `Confirm and send ${money}`}
          </button>
          {SHOW_CODE && (
            <button
              type="button"
              className="text-button"
              onClick={async () => {
                const c = otp ?? (await api.devOtp(tx.id));
                if (c) {
                  setOtp(c);
                  setShowCode(true);
                } else setError("We could not find a code for this transfer.");
              }}
            >
              Show my code
            </button>
          )}
        </div>
      </form>
      {showCode && otp && <CodeModal code={otp} onClose={() => setShowCode(false)} />}
    </section>
  );
}

/** One precise sentence for this status, from the point of view of whoever is reading. */
function statusSentence(tx: Transaction, mine: boolean, blocked: boolean): string {
  const money = formatMoney(tx.amount);
  const to = groupAccount(tx.receiverAccountNumber);
  const at = tx.completedAt ? ` at ${formatDateTime(tx.completedAt)}` : "";
  switch (tx.status) {
    case "PENDING":
    case "PROCESSING":
      return mine ? `${money} is set aside while we check this transfer. This page updates by itself.` : `${money} is on its way to you. We are checking it, and this page updates by itself.`;
    case "PENDING_VERIFICATION":
      return mine ? `${money} is set aside until you enter the code. ${to} has not received anything yet.` : `The sender has to confirm with a code first. Nothing has been added to your balance yet.`;
    case "COMPLETED":
      return mine ? `${money} left your balance and reached ${to}${at}.` : `${money} was added to your balance${at}.`;
    case "FLAGGED":
      return mine ? `Cancelled. ${money} went back to your balance.${blocked ? " Your account is blocked until you contact the bank." : ""}` : "Cancelled and refunded to the sender. Nothing was added to your balance.";
    case "FAILED":
      return mine ? "This transfer did not go through. Check your balance before you try again." : "This transfer did not go through. Nothing was added to your balance.";
    default:
      return "";
  }
}

/** Everyday words for each step, from the status alone; the bank's own wording and reasons stay out of the page. */
function stepsFor(tx: Transaction, mine: boolean): Step[] {
  const who = mine ? "your account" : "the sender's account";
  return transactionSteps(tx.status).map((st, i, all) => {
    // The services keep only a start and an end, so only those lines carry a time.
    const at = i === 0 ? tx.createdAt : i === all.length - 1 && st.state === "done" ? tx.completedAt : null;
    st = { ...st, at };
    switch (st.title) {
      case "Money taken from your account":
        return { ...st, title: mine ? st.title : "Money taken from the sender's account", detail: "Kept safe until the transfer is finished." };
      case "Safety check":
        return { ...st, detail: st.state === "now" ? "We are checking this transfer." : st.state === "stopped" ? "The safety check stopped this transfer." : tx.status === "PENDING_VERIFICATION" ? "This transfer looked unusual, so we need a code." : "Passed." };
      case "Confirm with a code":
        return { ...st, detail: mine ? "Enter the 6-digit code we sent you." : "The sender has to enter the code." };
      case "Sent to the receiver":
        return { ...st, title: "Sent to the receiver", detail: st.state === "done" ? "The money has arrived." : tx.status === "PENDING_VERIFICATION" ? "Happens after the code is confirmed." : "Happens once the check is passed." };
      case "Refunded":
        return { ...st, title: "Cancelled and refunded", detail: `The money went back to ${who}.` };
      default:
        return { ...st, detail: "We could not complete this transfer." };
    }
  });
}

function Missing() {
  return (
    <div className="empty-state center" role="status">
      <EmptyArt kind="notfound" size={160} />
      <h1 className="empty-state-title">We could not find this transfer</h1>
      <p>The link may be wrong, or the transfer belongs to another account.</p>
      <div className="actions">
        <Link href="/transactions" className="cta">
          See all transactions
        </Link>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading the transfer">
      <Skeleton w={200} h={40} mt={8} />
      <Skeleton w="min(360px, 80%)" h={56} mt={14} />
      <Skeleton w="min(460px, 100%)" h={24} mt={16} />
      <Skeleton w="100%" h={190} mt={32} />
    </div>
  );
}

function Body({ id, account }: { id: string; account: Account }) {
  const { refresh } = useSession();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [missing, setMissing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);

  const load = useCallback(async () => {
    try {
      setTx(await api.getTransaction(id));
      setFailed(false);
    } catch (e) {
      if (e instanceof ApiError && e.status !== 0 && e.status < 500 && e.status !== 429) setMissing(true);
      else setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const info = tx ? transactionStatus(tx.status) : null;
  const live = !!tx && (info?.live ?? false);
  // Moving statuses refresh on their own; a transfer that waits for a code is checked less often.
  usePoll(load, live, 1500);
  usePoll(load, tx?.status === "PENDING_VERIFICATION", 5000);

  // The polling gives up after 90 seconds (usePoll), so say so instead of looking frozen.
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => setSlow(true), 90_000);
    return () => clearTimeout(t);
  }, [live]);

  // The balance changes when a transfer settles, so re-read it once the status stops moving.
  const settled = tx && !info?.live && tx.status !== "PENDING_VERIFICATION" ? tx.status : null;
  // `refresh` changes identity whenever the session changes, so it is read through a ref to avoid a refresh loop.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });
  useEffect(() => {
    if (settled) void refreshRef.current();
  }, [settled]);

  const me = account.accountNumber;
  if (missing || (tx && tx.senderAccountNumber !== me && tx.receiverAccountNumber !== me)) return <Missing />;
  if (failed && !tx)
    return (
      <div className="notice alert" role="alert">
        <p className="notice-label">This transfer could not be loaded</p>
        <p>The bank did not answer. Your money is not affected. Try again in a moment.</p>
        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" className="cta cta-quiet" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </div>
    );
  if (!tx || !info) return <Loading />;

  const dir = directionOf(tx, me);
  const mine = dir === "sent";
  const otherNumber = mine ? tx.receiverAccountNumber : tx.senderAccountNumber;
  const void_ = tx.status === "FLAGGED" || tx.status === "FAILED";
  const blocked = account.status === "BLOCKED";
  const when = tx.completedAt ? "" : `Started ${formatDateTime(tx.createdAt)}`;
  const sentence = statusSentence(tx, mine, blocked);
  const done = tx.status === "COMPLETED";

  const holding = tx.status === "PENDING" || tx.status === "PROCESSING";
  const needsCode = tx.status === "PENDING_VERIFICATION" && mine;

  return (
    <>
      <header className={`grid ${s.hero}`}>
        <div className={s.headline}>
          <div className={s.line}>
            <StatusMark info={info} />
            {when && <span className={s.when}>{when}</span>}
          </div>
          <h1 className={s.title} tabIndex={-1}>
            {headline(tx.status, mine)}
          </h1>
          {tx.status === "FLAGGED" && mine ? (
            <div className="notice good" role="status" aria-live="polite">
              <p className="notice-label">Your money is back</p>
              <p>{sentence}</p>
            </div>
          ) : tx.status === "FAILED" ? (
            <div className="notice alert" role="status" aria-live="polite">
              <p className="notice-label">Did not go through</p>
              <p>{sentence}</p>
            </div>
          ) : (
            <p className={s.lead} aria-live="polite">
              {sentence}
            </p>
          )}
          {holding && mine && <Countdown since={tx.createdAt} seconds={HOLD_SECONDS} label="Time left before we cancel it and return your money" expired="Taking longer than usual. We are checking, and if it cannot finish your money comes back." />}
          {failed && (
            <p className={s.sub} role="status">
              Not refreshing right now. This is the last result the bank gave.{" "}
              <button type="button" className={s.link} onClick={() => void load()}>
                Check now
              </button>
            </p>
          )}
          {live && slow && (
            <p className={s.sub} role="status">
              This is taking longer than usual and the page has stopped refreshing.{" "}
              <button type="button" className={s.link} onClick={() => void load()}>
                Check now
              </button>
            </p>
          )}
        </div>

        <aside className={s.slipCol} aria-label="Transfer summary">
          <div className={s.slip}>
            <Guilloche variant="moire" seed={tx.id} density={0.8} className={s.slipArt} />
            <p className="label">{mine ? "Sent to" : "Received from"}</p>
            <p className={s.slipWho}>{groupAccount(otherNumber)}</p>
            <p className={`${s.amount}${tx.amount >= 1e6 ? " " + s.long : ""}${void_ ? " " + s.void : ""}${done && !mine ? " " + s.in : ""}`}>
              <Money value={tx.amount} sign={mine ? "-" : "+"} />
            </p>
            <dl className={s.slipFacts}>
              {tx.description && (
                <div>
                  <dt>Note</dt>
                  <dd>{tx.description}</dd>
                </div>
              )}
              <div>
                <dt>Started</dt>
                <dd>{formatDateTime(tx.createdAt)}</dd>
              </div>
              {tx.completedAt && (
                <div>
                  <dt>Completed</dt>
                  <dd>{formatDateTime(tx.completedAt)}</dd>
                </div>
              )}
              {tx.referenceNumber && (
                <div>
                  <dt>Reference</dt>
                  <dd className="num">{tx.referenceNumber}</dd>
                </div>
              )}
            </dl>
            <Microprint id="slip-mp" className={s.slipMicro} />
            {done && (
              <p className={s.stamp} aria-hidden="true">
                <span>{mine ? "Arrived" : "Received"}</span>
                <span>{shortDateTime(tx.completedAt)}</span>
              </p>
            )}
          </div>
        </aside>
      </header>

      {needsCode && (
        <div className={`grid ${s.codeRowWrap}`}>
          <div className={s.codeCol}>
            <Verify tx={tx} onDone={(t) => setTx(t)} />
          </div>
        </div>
      )}

      <div className={`grid ${s.below}`}>
        <section className={s.stepsCol} aria-labelledby="steps-h">
          <h2 id="steps-h" className={s.h2}>
            What happened
          </h2>
          <Steps steps={stepsFor(tx, mine)} live={live} />
          <div className="actions">
            <Link href={mine && done ? `/send?to=${tx.receiverAccountNumber}` : "/send"} className="cta cta-quiet">
              {mine && done ? "Send to them again" : "Send money"}
            </Link>
            <Link href="/transactions" className="text-button">
              Back to the statement
            </Link>
          </div>
        </section>

        <aside className={s.notes} aria-label="What happens next and why we check">
          <section>
            <h2 className={`label ${s.noteHead}`}>What happens next</h2>
            <p>{nextLine(tx.status, mine)}</p>
          </section>
          {(tx.status === "PENDING_VERIFICATION" || tx.status === "PROCESSING" || tx.status === "PENDING" || tx.status === "FLAGGED") && (
            <section>
              <h2 className={`label ${s.noteHead}`}>Why we check transfers</h2>
              <p>Every transfer is held and checked before it is sent. We look more closely at:</p>
              <ul className={s.reasons}>
                {CHECK_REASONS.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <p className="muted">We do not say which one applied.</p>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

export default function TransactionDetail({ id }: { id: string }) {
  return (
    <main id="main" className="page">
      <Link href="/transactions" className={s.back}>
        <span aria-hidden="true">←&nbsp;</span>Statement
      </Link>
      <RequireAccount fallback={<Loading />}>{(a) => <Body id={id} account={a} />}</RequireAccount>
    </main>
  );
}
