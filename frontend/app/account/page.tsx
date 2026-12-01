"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import Icon from "@/components/Icon";
import { Balance } from "@/components/Money";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import Skeleton, { LedgerSkeleton } from "@/components/Skeleton";
import TransactionRow, { LedgerTable } from "@/components/TransactionRow";
import { api } from "@/lib/api";
import { formatDate, formatMoney, groupAccount } from "@/lib/money";
import type { Account, Transaction } from "@/lib/types";
import styles from "./account.module.css";

const TYPE_LABEL: Record<string, string> = { SAVINGS: "Savings", CURRENT: "Current", FIXED_DEPOSIT: "Fixed deposit" };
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
      className="copy-account"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {}
      }}
    >
      <span className="mono">{groupAccount(value)}</span>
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
    <dl className={styles.flows} aria-label={`Completed transfers, last ${DAYS} days`}>
      <div>
        <dt>In, last {DAYS} days</dt>
        <dd className="mono">{f ? (f.inn ? `+${formatMoney(f.inn)}` : formatMoney(0)) : <Skeleton w={96} h={18} />}</dd>
      </div>
      <div>
        <dt>Out, last {DAYS} days</dt>
        <dd className="mono">{f ? (f.out ? `−${formatMoney(f.out)}` : formatMoney(0)) : <Skeleton w={96} h={18} />}</dd>
      </div>
    </dl>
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
  if (rows.length === 0)
    return (
      <div className={styles.empty}>
        <p>Nothing here yet. Money you add or send will show up in this list.</p>
        <div className="actions">
          <Link href="/add-money" className="btn cta-quiet">
            Add money
          </Link>
        </div>
      </div>
    );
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
      <Skeleton w={240} h={35} />
      <Skeleton w={300} h={44} mt={4} />
      <Skeleton w={110} h={20} mt={20} />
      <Skeleton w={260} h={62} mt={6} />
      <Skeleton w={280} h={44} mt={20} />
    </div>
  );
}

function Dashboard({ a }: { a: Account }) {
  const me = a.accountNumber;
  const [rows, setRows] = useState<Transaction[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api
      .getTransactions(me)
      .then(setRows)
      .catch(() => setFailed(true));
  }, [me]);

  useEffect(() => {
    load();
  }, [load]);

  const waiting = rows?.filter((t) => t.status === "PENDING_VERIFICATION") ?? [];
  const blocked = a.status === "BLOCKED";

  return (
    <>
      <section className={styles.head} aria-label="Balance">
        <PageTitle>{a.accountHolderName}</PageTitle>
        <p className="summary">
          <span>{TYPE_LABEL[a.accountType] ?? a.accountType}</span>
          <CopyNumber value={a.accountNumber} />
          <span className={`status${a.status !== "ACTIVE" ? " attention" : ""}`}>
            <span className={`mark ${a.status === "ACTIVE" ? "done" : "stopped"}`} aria-hidden="true" />
            {STATUS_LABEL[a.status] ?? a.status}
          </span>
        </p>
        <div className={styles.top}>
          <div>
            <p className={`eyebrow ${styles.label}`}>Available balance</p>
            <Balance value={a.balance} />
            <div className="actions">
              <Link href="/send" className="btn">
                Send money
              </Link>
              <Link href="/add-money" className="btn cta-quiet">
                Add money
              </Link>
            </div>
          </div>
          <Flows rows={failed ? [] : rows} me={me} />
        </div>
      </section>

      {blocked && (
        <div className="notice alert" role="alert">
          <p className="notice-label">This account is blocked</p>
          <p>Money cannot be sent from it. This happens after a wrong one-time code. Contact the bank to open it again.</p>
        </div>
      )}

      <div className={styles.body}>
        <section className="section" aria-labelledby="recent-h">
          <div className="section-head">
            <h2 id="recent-h">Recent activity</h2>
            <Link href="/transactions" prefetch={false} className="text-button">
              All transactions
            </Link>
          </div>
          {waiting.length > 0 && (
            <div className={styles.attention} role="status">
              <p>{waiting.length === 1 ? "1 transfer is waiting for a one-time code." : `${waiting.length} transfers are waiting for a one-time code.`}</p>
              <Link href={waiting.length === 1 ? `/transactions/${waiting[0].id}` : "/transactions"} prefetch={false} className="text-button">
                {waiting.length === 1 ? "Enter the code" : "Review"}
              </Link>
            </div>
          )}
          <Recent me={me} rows={rows} failed={failed} retry={load} />
        </section>

        <section className={`section ${styles.aside}`} aria-labelledby="details-h">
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
      </div>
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
