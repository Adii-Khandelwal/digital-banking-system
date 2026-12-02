"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import EmptyArt from "@/components/EmptyArt";
import Field from "@/components/Field";
import { openCheckout } from "@/components/RazorpayButton";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import Skeleton, { LedgerSkeleton } from "@/components/Skeleton";
import SuccessMark from "@/components/SuccessMark";
import StatusMark from "@/components/StatusMark";
import { LedgerRow, LedgerTable } from "@/components/TransactionRow";
import { ApiError, api, describeError } from "@/lib/api";
import { formatDate, formatMoney, parseAmount } from "@/lib/money";
import { useSession } from "@/lib/session";
import { paymentStatus } from "@/lib/status";
import type { StatusInfo } from "@/lib/status";
import type { Account, Payment } from "@/lib/types";
import { usePoll } from "@/lib/usePoll";
import styles from "./add-money.module.css";

type Phase =
  | { name: "form" }
  | { name: "opening" }
  | { name: "paying" }
  | { name: "confirming"; paymentId: string; amount: number }
  | { name: "done"; amount: number }
  | { name: "failed" }
  | { name: "dismissed" };

const QUICK = [500, 1000, 5000];
const SHOWN = 8;
const RECEIVED: StatusInfo = {
  label: "Received",
  shape: "done",
  tone: "positive",
  attention: false,
  live: false,
  explain: "",
};
const WAITING: StatusInfo = {
  label: "Adding to your account",
  shape: "held",
  tone: "teal",
  attention: false,
  live: true,
  explain: "",
};
const stamp = (p: Payment) =>
  p.createdAt ? new Date(p.createdAt).getTime() || 0 : 0;

function Topups({
  rows,
  failed,
  retry,
}: {
  rows: Payment[] | null;
  failed: boolean;
  retry: () => void;
}) {
  if (!rows)
    return failed ? (
      <TopupsFailed retry={retry} />
    ) : (
      <LedgerSkeleton rows={2} />
    );
  if (rows.length === 0 && failed) return <TopupsFailed retry={retry} />;
  if (rows.length === 0)
    return (
      <div className="panel empty-state center">
        <EmptyArt kind="topups" size={144} />
        <p className="empty-state-title">No top-ups yet</p>
        <p>
          Your first one will be listed here as soon as the payment goes
          through.
        </p>
      </div>
    );
  const sorted = [...rows].sort((a, b) => stamp(b) - stamp(a));
  return (
    <>
      <div className={`panel ${styles.paper}`}>
        <LedgerTable>
          {sorted.slice(0, SHOWN).map((p) => (
            <LedgerRow
              key={p.id}
              date={formatDate(p.createdAt)}
              title={p.description?.trim() || "Added money"}
              sub={p.razorpayPaymentId ? "Card or UPI" : "No payment made"}
              value={p.amount}
              sign={p.status === "COMPLETED" ? "+" : "none"}
              amountWord={p.status === "COMPLETED" ? "Added" : undefined}
              status={<StatusMark info={paymentStatus(p.status)} />}
              voided={
                p.status === "FAILED" ||
                p.status === "CREATED" ||
                p.status === "REFUNDED"
              }
            />
          ))}
        </LedgerTable>
      </div>
      {sorted.length > SHOWN && (
        <p className={`note ${styles.fine}`}>
          Showing the latest {SHOWN} of {sorted.length}.
        </p>
      )}
    </>
  );
}

function TopupsFailed({ retry }: { retry: () => void }) {
  return (
    <div className="notice alert" role="alert">
      <p className="notice-label">We could not load your top-ups</p>
      <p>Try again in a moment.</p>
      <div className="actions" style={{ marginTop: 8 }}>
        <button type="button" className="cta cta-quiet" onClick={retry}>
          Try again
        </button>
      </div>
    </div>
  );
}

function AddMoney({ account }: { account: Account }) {
  const { refresh } = useSession();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [stage, setStage] = useState(0);
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  const loadPayments = useCallback(async () => {
    try {
      setPayments(await api.getPayments(account.accountNumber));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, [account.accountNumber]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  // After paying, the bank is told by Razorpay's webhook a moment later: watch the payment until it is marked.
  const waitingFor = phase.name === "confirming" ? phase.paymentId : null;
  usePoll(loadPayments, !!waitingFor, 2000, 120_000);
  useEffect(() => {
    if (!waitingFor || !payments) return;
    const p = payments.find((x) => x.id === waitingFor);
    if (p?.status === "COMPLETED") {
      setPhase({ name: "done", amount: p.amount });
      setAwaitingCredit(true);
      void refresh();
    } else if (p?.status === "FAILED") setPhase({ name: "failed" });
  }, [waitingFor, payments, refresh]);

  // The payment is marked first and the money lands in the balance a moment later: keep reading the balance until it moves.
  const [awaitingCredit, setAwaitingCredit] = useState(false);
  const balanceAtStart = useRef(account.balance);
  useEffect(() => {
    if (phase.name === "confirming") balanceAtStart.current = account.balance;
  }, [phase.name, account.balance]);
  useEffect(() => {
    if (awaitingCredit && account.balance !== balanceAtStart.current)
      setAwaitingCredit(false);
  }, [awaitingCredit, account.balance]);
  usePoll(refresh, awaitingCredit, 2000, 30_000);

  // Be honest when the bank is slow, and when polling has stopped.
  useEffect(() => {
    if (!waitingFor) return;
    const a = setTimeout(() => setStage(1), 20_000);
    const b = setTimeout(() => setStage(2), 120_000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [waitingFor]);

  // Keyboard and screen reader users land on the new state.
  useEffect(() => {
    if (
      phase.name !== "form" &&
      phase.name !== "opening" &&
      phase.name !== "paying"
    )
      panel.current?.focus();
  }, [phase.name]);

  const value = useMemo(() => parseAmount(amount), [amount]);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (value === null)
      return setError("Enter an amount above zero, with at most two decimals.");
    setError(null);
    setProblem(null);
    setPhase({ name: "opening" });
    try {
      const order = await api.createOrder({
        accountNumber: account.accountNumber,
        amount: value,
        description: "Added money",
      });
      setPhase({ name: "paying" });
      await openCheckout({
        key: order.razorpayKeyId,
        orderId: order.razorpayOrderId,
        amountPaise: Math.round(order.amount * 100),
        currency: order.currency,
        description: "Add money to Passbook",
        onPaid: () => {
          setStage(0);
          setPhase({
            name: "confirming",
            paymentId: order.paymentId,
            amount: order.amount,
          });
        },
        onDismiss: () =>
          setPhase((p) => (p.name === "paying" ? { name: "dismissed" } : p)),
        onFailed: () => setPhase({ name: "failed" }),
      });
    } catch (err) {
      setProblem(
        err instanceof ApiError
          ? describeError(err, { 400: "We could not find your account." })
          : "We could not reach the bank. Check your connection and try again.",
      );
      setPhase({ name: "form" });
    }
  };

  const reset = () => {
    setAmount("");
    setPhase({ name: "form" });
    void loadPayments();
  };

  const busy = phase.name === "opening" || phase.name === "paying";
  const showForm = phase.name !== "confirming" && phase.name !== "done";
  const after =
    value === null ? null : Math.round((account.balance + value) * 100) / 100;

  return (
    <>
      {problem && (
        <div className="notice alert" role="alert">
          <p className="notice-label">We could not start the payment</p>
          <p>{problem}</p>
        </div>
      )}

      {phase.name === "confirming" && (
        <div
          ref={panel}
          tabIndex={-1}
          className={`card fade-in ${styles.panel}`}
          role="status"
          aria-live="polite"
        >
          <h2>Payment received</h2>
          <p>
            We are adding {formatMoney(phase.amount)} to your account. Keep this
            page open. It usually takes a few seconds.
          </p>
          <dl className={styles.steps}>
            <div>
              <dt>Payment</dt>
              <dd>
                <StatusMark info={RECEIVED} />
              </dd>
            </div>
            <div>
              <dt>Your balance</dt>
              <dd>
                <StatusMark info={WAITING} />
              </dd>
            </div>
          </dl>
          {stage >= 1 && (
            <p className={styles.live}>
              {stage === 1
                ? "This is taking longer than usual. Your payment is safe and your balance will update soon. You can leave this page."
                : "We stopped checking for you. Your payment is safe. Press Check now, or look at your top-ups below later."}
            </p>
          )}
          {stage >= 1 && (
            <div className="actions" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="cta cta-quiet"
                onClick={() => void loadPayments()}
              >
                Check now
              </button>
              <Link href="/account" className="text-button">
                Go to account
              </Link>
            </div>
          )}
        </div>
      )}

      {phase.name === "done" && (
        <div
          ref={panel}
          tabIndex={-1}
          className={`card ${styles.done}`}
          role="status"
        >
          <SuccessMark size={64} label="Money added" />
          <h2>{formatMoney(phase.amount)} added</h2>
          <p>
            Your balance is now{" "}
            <span className="mono">{formatMoney(account.balance)}</span>.
          </p>
          <div className="actions">
            <Link href="/account" className="btn">
              Go to account
            </Link>
            <button type="button" className="cta cta-quiet" onClick={reset}>
              Add more
            </button>
          </div>
        </div>
      )}

      {phase.name === "failed" && (
        <div ref={panel} tabIndex={-1} className="notice alert" role="alert">
          <p className="notice-label">The payment did not go through</p>
          <p>
            Nothing was taken and nothing was added to your balance. Your amount
            is still filled in below, so you can try again.
          </p>
        </div>
      )}

      {phase.name === "dismissed" && (
        <div ref={panel} tabIndex={-1} className="notice info" role="status">
          <p className="notice-label">Payment window closed</p>
          <p>
            You closed it before paying, so nothing was added. Your amount is
            still filled in below.
          </p>
        </div>
      )}

      {showForm && (
        <form className={styles.formCard} onSubmit={start} noValidate>
          <Field
            label="How much would you like to add?"
            prefix="₹"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={error}
            disabled={busy}
          />
          <div className={styles.quick} role="group" aria-label="Quick amounts">
            {QUICK.map((n) => (
              <button
                key={n}
                type="button"
                className="cta cta-quiet"
                aria-pressed={value === n}
                disabled={busy}
                onClick={() => {
                  setAmount(String(n));
                  setError(null);
                }}
              >
                {formatMoney(n).replace(/\.00$/, "")}
              </button>
            ))}
          </div>
          <dl className={styles.after} aria-live="polite">
            <div>
              <dt>Balance now</dt>
              <dd className="mono">{formatMoney(account.balance)}</dd>
            </div>
            <div>
              <dt>After adding</dt>
              <dd className={`mono${after === null ? " " + styles.dim : ""}`}>
                {after === null ? "Enter an amount" : formatMoney(after)}
              </dd>
            </div>
          </dl>
          <button type="submit" className="cta btn-block" disabled={busy}>
            {phase.name === "opening"
              ? "Getting your payment ready…"
              : phase.name === "paying"
                ? "Finish in the payment window"
                : phase.name === "failed" || phase.name === "dismissed"
                  ? "Try again"
                  : "Continue to payment"}
          </button>
          <p className={styles.note}>
            You pay by card or UPI on Razorpay&apos;s secure page, which opens
            when you continue.
          </p>
          <div className="notice info" style={{ marginTop: 4 }}>
            <p className="notice-label">Test payment</p>
            <p>This is a practice bank, so no real money moves. On the payment page use card 4111 1111 1111 1111, any future date and any 3 digits.</p>
          </div>
        </form>
      )}

      <section className={styles.topups} aria-labelledby="topups-h">
        <h2 id="topups-h">Recent top-ups</h2>
        <Topups
          rows={payments}
          failed={loadFailed}
          retry={() => void loadPayments()}
        />
      </section>
    </>
  );
}

const HOW = [
  { title: "Choose an amount", text: "Type how much to add, or pick one of the quick amounts." },
  { title: "Pay on the payment page", text: "A secure window from Razorpay opens. Pay by card or UPI." },
  { title: "Watch it arrive", text: "A few seconds after you pay, the money shows in your balance and in your statement." },
];

export default function AddMoneyPage() {
  return (
    <main id="main" className="page">
      <PageTitle className="page-title">Add money</PageTitle>
      <p className="page-lead">Pay by card or UPI. The money reaches your balance within moments of the payment going through.</p>
      <div className={`grid ${styles.layout}`}>
        <div className={styles.main}>
          <RequireAccount
            fallback={
              <div role="status" aria-label="Loading" style={{ marginTop: 20 }}>
                <Skeleton w={60} h={20} />
                <Skeleton h={52} mt={6} />
                <Skeleton w={240} h={44} mt={20} />
                <Skeleton h={84} mt={20} />
                <Skeleton w={190} h={44} mt={20} />
              </div>
            }
          >
            {(a) => <AddMoney account={a} />}
          </RequireAccount>
        </div>
        <aside className={styles.how} aria-labelledby="how-h">
          <h2 id="how-h" className="label">
            How it works
          </h2>
          <ol>
            {HOW.map((h) => (
              <li key={h.title}>
                <b>{h.title}</b>
                <span>{h.text}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </main>
  );
}
