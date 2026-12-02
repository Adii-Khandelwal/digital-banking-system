"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import Avatar from "@/components/Avatar";
import BalanceChart from "@/components/BalanceChart";
import EmptyArt from "@/components/EmptyArt";
import Guilloche from "@/components/Guilloche";
import Icon from "@/components/Icon";
import { Balance } from "@/components/Money";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import Skeleton, { LedgerSkeleton } from "@/components/Skeleton";
import TransactionRow, { LedgerTable } from "@/components/TransactionRow";
import { api } from "@/lib/api";
import { balanceHistory } from "@/lib/balanceHistory";
import { formatDate, formatMoney, groupAccount } from "@/lib/money";
import type { Account, Payment, Transaction } from "@/lib/types";
import styles from "./account.module.css";

const TYPE_LABEL: Record<string, string> = { SAVINGS: "Savings account", CURRENT: "Current account", FIXED_DEPOSIT: "Fixed deposit account" };
const STATUS_LABEL: Record<string, string> = { ACTIVE: "Active", BLOCKED: "Blocked", CLOSED: "Closed" };
const DAYS = 30;

/** Completed money in and out over the last 30 days, summed in paise so floats cannot drift. */
function flows(rows: Transaction[], me: string) {
  const since = Date.now() - DAYS * 864e5;
  let inn = 0;
  let out = 0;
  for (const t of rows) {
    if (t.status !== "COMPLETED" || !t.createdAt || new Date(t.createdAt).getTime() < since) continue;
    const paise = Math.round(t.amount * 100);
    if (t.senderAccountNumber === me) out += paise;
    else inn += paise;
  }
  return { inn: inn / 100, out: out / 100 };
}

function CopyNumber({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`copy-account ${styles.copy}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {}
      }}
    >
      <span className="passbook-number">{groupAccount(value)}</span>
      <Icon name={done ? "check" : "copy"} size={16} />
      <span className="sr-only" aria-live="polite">
        {done ? "Copied" : "Copy account number"}
      </span>
    </button>
  );
}

function Flows({ rows, me }: { rows: Transaction[] | null; me: string }) {
  const f = rows ? flows(rows, me) : null;
  return (
    <dl className={`panel ${styles.flows}`} aria-label={`Completed transfers, last ${DAYS} days`}>
      <div>
        <dt>Money in, last {DAYS} days</dt>
        <dd className={`mono ${styles.in}`}>{f ? (f.inn ? `+${formatMoney(f.inn)}` : formatMoney(0)) : <Skeleton w={96} h={20} />}</dd>
      </div>
      <div>
        <dt>Money out, last {DAYS} days</dt>
        <dd className="mono">{f ? (f.out ? `−${formatMoney(f.out)}` : formatMoney(0)) : <Skeleton w={96} h={20} />}</dd>
      </div>
    </dl>
  );
}

/** The people you sent money to most recently, newest first, once each. */
function recipients(rows: Transaction[], me: string) {
  const seen = new Map<string, string | null>();
  for (const t of [...rows].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))) {
    if (t.senderAccountNumber === me && t.receiverAccountNumber !== me && !seen.has(t.receiverAccountNumber)) seen.set(t.receiverAccountNumber, t.createdAt);
  }
  return [...seen].slice(0, 4);
}

function SendAgain({ rows, me }: { rows: Transaction[]; me: string }) {
  const list = recipients(rows, me);
  if (list.length === 0) return null;
  return (
    <section className="section" aria-labelledby="again-h">
      <h2 id="again-h">Send again</h2>
      <ul className={`panel list-enter ${styles.again}`}>
        {list.map(([num, at]) => (
          <li key={num}>
            <Link href={`/send?to=${num}`} prefetch={false} className={styles.person}>
              <Avatar digits={num} size={40} />
              <span className={styles.who}>
                <span>Account ending {num.slice(-4)}</span>
                <span className={styles.when}>Last sent {formatDate(at)}</span>
              </span>
              <Icon name="send" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Recent({ me, rows, failed, retry }: { me: string; rows: Transaction[] | null; failed: boolean; retry: () => void }) {
  if (failed)
    return (
      <div className={styles.retry} role="alert">
        <p>We cannot load your activity right now. Try again in a moment.</p>
        <div className="actions">
          <button type="button" className="cta cta-quiet" onClick={retry}>
            Try again
          </button>
        </div>
      </div>
    );
  if (!rows) return <LedgerSkeleton rows={5} />;
  return (
    <LedgerTable>
      {rows.slice(0, 5).map((t) => (
        <TransactionRow key={t.id} t={t} me={me} />
      ))}
    </LedgerTable>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading your account">
      <div className={styles.coverSkeleton}>
        <Skeleton w={110} h={16} />
        <Skeleton w={260} h={32} mt={12} />
        <Skeleton w={280} h={56} mt={28} />
        <Skeleton w={220} h={20} mt={20} />
      </div>
      <Skeleton h={190} mt={24} />
    </div>
  );
}

function FirstSteps() {
  return (
    <section className={`panel fade-in ${styles.first}`} aria-labelledby="first-h">
      <div className="empty-state">
        <EmptyArt kind="transactions" size={176} />
        <h2 id="first-h" className="empty-state-title">
          Your passbook is ready
        </h2>
        <p>Nothing has happened in this account yet. Add some money first, then you can send it to anyone with an account number.</p>
        <ol className={styles.steps}>
          <li>Add money with your card or UPI.</li>
          <li>Send it to a friend using their 12-digit account number.</li>
          <li>See every payment listed here, newest first.</li>
        </ol>
        <div className="actions">
          <Link href="/add-money" className="btn">
            Add money
          </Link>
        </div>
      </div>
    </section>
  );
}

function Dashboard({ a }: { a: Account }) {
  const me = a.accountNumber;
  const [rows, setRows] = useState<Transaction[] | null>(null);
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api
      .getTransactions(me)
      .then(setRows)
      .catch(() => setFailed(true));
    // The chart can do without top-ups; it just shows less.
    api
      .getPayments(me)
      .then(setPayments)
      .catch(() => setPayments([]));
  }, [me]);

  useEffect(() => {
    load();
  }, [load]);

  const waiting = rows?.filter((t) => t.status === "PENDING_VERIFICATION") ?? [];
  const blocked = a.status === "BLOCKED";
  const points = useMemo(() => (rows && payments ? balanceHistory(a.balance, me, rows, payments, new Date(), a.createdAt) : null), [rows, payments, a.balance, a.createdAt, me]);
  const isNew = !failed && rows !== null && rows.length === 0 && (payments?.length ?? 0) === 0 && payments !== null;

  return (
    <>
      <section className={`passbook ${styles.cover}`} aria-label="Your account">
        <Guilloche variant="band" />
        <Guilloche variant="rosette" />
        <p className="passbook-label">{TYPE_LABEL[a.accountType] ?? "Account"}</p>
        <PageTitle className={styles.holder}>{a.accountHolderName}</PageTitle>
        <p className={`passbook-label ${styles.balanceLabel}`}>Available balance</p>
        <Balance value={a.balance} />
        <div className={styles.meta}>
          <CopyNumber value={a.accountNumber} />
          <span className={`${styles.state}${a.status !== "ACTIVE" ? " " + styles.stateBad : ""}`}>
            <span className={`mark ${a.status === "ACTIVE" ? "done" : "stopped"}`} aria-hidden="true" />
            {STATUS_LABEL[a.status] ?? a.status}
          </span>
        </div>
        <div className={styles.cta}>
          <Link href="/send" className="btn">
            <Icon name="send" size={18} />
            Send money
          </Link>
          <Link href="/add-money" className="btn cta-quiet">
            <Icon name="plus" size={18} />
            Add money
          </Link>
        </div>
      </section>

      {blocked && (
        <div className="notice alert" role="alert">
          <p className="notice-label">This account is blocked</p>
          <p>Money cannot be sent from it. This happens after a wrong one-time code. Contact the bank to open it again.</p>
        </div>
      )}

      {waiting.length > 0 && (
        <div className="notice info fade-in" role="status">
          <p className="notice-label">Waiting for a one-time code</p>
          <p>
            {waiting.length === 1 ? "One transfer is" : `${waiting.length} transfers are`} on hold until you enter the code we sent you.{" "}
            <Link href={waiting.length === 1 ? `/transactions/${waiting[0].id}` : "/transactions"} prefetch={false} className="text-button">
              {waiting.length === 1 ? "Enter the code" : "See which ones"}
            </Link>
          </p>
        </div>
      )}

      {isNew ? (
        <FirstSteps />
      ) : (
        <div className={styles.body}>
          <div className={styles.main}>
            <section className={`panel ${styles.chart}`} aria-label="Balance over time">
              {points === null ? <Skeleton h={230} /> : failed ? <p className="chart-empty">We cannot draw your balance history right now.</p> : <BalanceChart points={points} title="Balance over time" height={168} />}
            </section>

            <section className="section" aria-labelledby="recent-h">
              <div className="section-head">
                <h2 id="recent-h">Recent activity</h2>
                <Link href="/transactions" prefetch={false} className="text-button">
                  See all
                </Link>
              </div>
              <Recent me={me} rows={rows} failed={failed} retry={load} />
            </section>
          </div>

          <aside className={styles.side}>
            <section aria-label="Last 30 days">
              <Flows rows={failed ? [] : rows} me={me} />
            </section>
            {rows && <SendAgain rows={rows} me={me} />}
            <section className="section" aria-labelledby="details-h">
              <h2 id="details-h">Account details</h2>
              <dl className="facts">
                <div>
                  <dt>Holder</dt>
                  <dd>{a.accountHolderName}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{a.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd className="mono">{a.phone}</dd>
                </div>
                {a.createdAt && (
                  <div>
                    <dt>Opened</dt>
                    <dd>{formatDate(a.createdAt)}</dd>
                  </div>
                )}
              </dl>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}

export default function AccountPage() {
  return (
    <main className="page">
      <RequireAccount fallback={<Loading />}>{(a) => <Dashboard a={a} />}</RequireAccount>
    </main>
  );
}
