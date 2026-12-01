"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import OtpInput from "@/components/OtpInput";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import Skeleton from "@/components/Skeleton";
import StatusMark from "@/components/StatusMark";
import Steps from "@/components/Steps";
import { amountText, directionOf } from "@/components/TransactionRow";
import { api, ApiError, describeError } from "@/lib/api";
import { formatDateTime, formatMoney, groupAccount } from "@/lib/money";
import { isCompleteOtp, OTP_LENGTH } from "@/lib/otp";
import { useSession } from "@/lib/session";
import { transactionStatus, transactionSteps, type Step } from "@/lib/status";
import type { Account, Transaction } from "@/lib/types";
import { usePoll } from "@/lib/usePoll";
import s from "./Transaction.module.css";

const DEV_OTP = process.env.NEXT_PUBLIC_DEV_OTP === "true";

function Verify({ tx, onDone }: { tx: Transaction; onDone: (t: Transaction) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errId = useId();
  const complete = isCompleteOtp(code);
  const money = formatMoney(tx.amount);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complete) return setError(`Enter all ${OTP_LENGTH} digits.`);
    setBusy(true);
    setError(null);
    try {
      onDone(await api.verifyOtp(tx.id, code));
    } catch (err) {
      setError(describeError(err, { 0: "We could not reach the bank. Check your internet connection and try again. Your code has not been used.", 409: "This transfer is no longer waiting for a code.", 400: "We could not check the code. Try again in a moment." }));
      setBusy(false);
    }
  };

  return (
    <section className={s.verify} aria-labelledby="otp-h">
      <h2 id="otp-h">Enter your code</h2>
      <p className={s.hint}>We sent you a {OTP_LENGTH}-digit code. It works for 5 minutes.</p>
      <form onSubmit={submit} noValidate>
        <div className={s.codeRow}>
          <OtpInput value={code} onChange={setCode} invalid={!!error} disabled={busy} describedBy={error ? errId : undefined} />
          <p className={s.count} aria-hidden="true">
            {code.length} of {OTP_LENGTH} digits
          </p>
          {error && (
            <p className={s.error} id={errId} role="alert">
              {error}
            </p>
          )}
        </div>
        <p className={s.once}>
          <strong>You get one try.</strong> A wrong code cancels this transfer, refunds {money} to your account and blocks it until you contact the bank. Compare the digits with the message, then confirm.
        </p>
        <div className="actions">
          <button type="submit" className="cta" disabled={busy || !complete}>
            {busy ? "Checking…" : `Confirm ${money}`}
          </button>
          {DEV_OTP && (
            <button
              type="button"
              className="text-button"
              onClick={async () => {
                const otp = await api.devOtp(tx.id);
                if (otp) setCode(otp);
                else setError("No development code is available for this transfer.");
              }}
            >
              Fill the code (development only)
            </button>
          )}
        </div>
      </form>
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
  return transactionSteps(tx.status).map((st) => {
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
    <>
      <PageTitle className="page-title">Transfer not found</PageTitle>
      <p className={s.lead}>We could not find this transfer. The link may be wrong, or the transfer belongs to another account.</p>
      <div className="actions">
        <Link href="/transactions" className="cta">
          All transactions
        </Link>
      </div>
    </>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading the transfer">
      <Skeleton w={180} h={22} mt={8} />
      <Skeleton w="min(320px, 70%)" h={44} mt={6} />
      <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--line)" }}>
        <Skeleton w={200} h={22} />
        <Skeleton w="min(460px, 100%)" h={26} mt={10} />
      </div>
      <div style={{ marginTop: 40 }}>
        <Skeleton w={160} h={26} />
        <Skeleton w="100%" h={150} mt={14} />
      </div>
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
  const other = groupAccount(mine ? tx.receiverAccountNumber : tx.senderAccountNumber);
  const void_ = tx.status === "FLAGGED" || tx.status === "FAILED";
  const when = tx.completedAt ? `Completed ${formatDateTime(tx.completedAt)}` : `Started ${formatDateTime(tx.createdAt)}`;

  return (
    <>
      <p className={s.dir}>
        {mine ? "Sent to" : "Received from"} <span className={`mono ${s.acct}`}>{other}</span>
      </p>
      <PageTitle className={`${s.amount}${void_ ? " " + s.void : ""}`}>{amountText(tx, me)}</PageTitle>
      <div className={s.line}>
        <StatusMark info={info} />
        <span className={s.when}>{when}</span>
      </div>
      <p className={s.lead} aria-live="polite">
        {statusSentence(tx, mine, account.status === "BLOCKED")}
      </p>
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

      {tx.status === "PENDING_VERIFICATION" && mine && <Verify tx={tx} onDone={(t) => setTx(t)} />}

      <section className="section" aria-labelledby="steps-h">
        <h2 id="steps-h">What happened</h2>
        <div className={s.steps}>
          <Steps steps={stepsFor(tx, mine)} live={live} />
        </div>
      </section>

      <section className="section" aria-labelledby="facts-h">
        <h2 id="facts-h">Details</h2>
        <dl className="facts" style={{ marginTop: 8 }}>
          <div>
            <dt>From</dt>
            <dd className="mono">
              {groupAccount(tx.senderAccountNumber)}
              {mine && <span className="muted"> (you)</span>}
            </dd>
          </div>
          <div>
            <dt>To</dt>
            <dd className="mono">
              {groupAccount(tx.receiverAccountNumber)}
              {!mine && <span className="muted"> (you)</span>}
            </dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd className="mono">{formatMoney(tx.amount)}</dd>
          </div>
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
              <dt>Reference number</dt>
              <dd className="mono">{tx.referenceNumber}</dd>
            </div>
          )}
        </dl>
      </section>

      <div className="actions">
        <Link href="/send" className="cta cta-quiet">
          Send another
        </Link>
      </div>
    </>
  );
}

export default function TransactionDetail({ id }: { id: string }) {
  return (
    <main className="page page-narrow">
      <Link href="/transactions" className={s.back}>
        Transactions
      </Link>
      <RequireAccount fallback={<Loading />}>{(a) => <Body id={id} account={a} />}</RequireAccount>
    </main>
  );
}
