"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import EmptyArt from "@/components/EmptyArt";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import { LedgerSkeleton } from "@/components/Skeleton";
import { Money } from "@/components/Money";
import TransactionRow, { LedgerTable, TopupRow, counterparty, directionOf } from "@/components/TransactionRow";
import { api } from "@/lib/api";
import { buildEntries, withBalances, type BalancedEntry } from "@/lib/statement";
import { formatDate, formatMoney, groupAccount } from "@/lib/money";
import { matchesAll } from "@/lib/searchMatch";
import { transactionStatus } from "@/lib/status";
import type { Account, Payment, Transaction } from "@/lib/types";
import { useSlashFocus } from "@/lib/useSlashFocus";
import styles from "./transactions.module.css";

type Tab = "all" | "sent" | "received" | "attention";
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sent", label: "Sent" },
  { id: "received", label: "Received" },
  { id: "attention", label: "Needs attention" },
];

const PAGE = 100;
const count = (n: number) => n.toLocaleString("en-IN");
const noun = (n: number) => `${count(n)} ${n === 1 ? "transaction" : "transactions"}`;
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" });

const inTab = (e: BalancedEntry, id: Tab, me: string) => {
  if (id === "all") return true;
  if (!e.tx) return id === "received"; // a top-up is money in and never needs attention
  return id === "attention" ? transactionStatus(e.tx.status).attention : directionOf(e.tx, me) === id;
};

/** Month heading text and a sortable key; undated rows go last. */
function monthOf(e: { ms: number }): { key: string; label: string } {
  const ms = e.ms;
  if (!ms) return { key: "none", label: "No date" };
  const d = new Date(ms);
  return { key: `${d.getFullYear()}-${d.getMonth()}`, label: monthFmt.format(d) };
}

function List({ account }: { account: Account }) {
  const me = account.accountNumber;
  const [rows, setRows] = useState<Transaction[] | null>(null);
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [limit, setLimit] = useState(PAGE);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useSlashFocus(input);

  const load = useCallback(() => {
    setFailed(false);
    api
      .getTransactions(me)
      .then(setRows)
      .catch(() => setFailed(true));
    // Top-ups are lines on the statement too; without them the running balance would not add up, so it is left out.
    api
      .getPayments(me)
      .then(setPayments)
      .catch(() => setPayments(null));
  }, [me]);

  useEffect(() => {
    load();
  }, [load]);

  // Rows that match the search; the tab counts are taken from these so they always add up with what is listed.
  const entries = useMemo(() => (rows ? withBalances(buildEntries(rows, payments ?? [], me), account.balance) : []), [rows, payments, me, account.balance]);
  const matching = useMemo(() => {
    if (!query.trim()) return entries;
    return entries.filter((e) =>
      matchesAll(e.tx ? [e.tx.description ?? "", counterparty(e.tx, me), transactionStatus(e.tx.status).label, formatMoney(e.tx.amount), e.tx.referenceNumber ?? ""].join(" ") : ["Money added", "Added to your account", formatMoney(e.pay!.amount)].join(" "), query),
    );
  }, [entries, query, me]);

  const counts = useMemo(() => Object.fromEntries(TABS.map((x) => [x.id, matching.filter((t) => inTab(t, x.id, me)).length])) as Record<Tab, number>, [matching, me]);
  const shown = useMemo(() => matching.filter((t) => inTab(t, tab, me)), [matching, tab, me]);
  const page = shown.slice(0, limit);

  const groups = useMemo(() => {
    const out: { key: string; label: string; rows: BalancedEntry[] }[] = [];
    for (const e of page) {
      const m = monthOf(e);
      const last = out[out.length - 1];
      if (last && last.key === m.key) last.rows.push(e);
      else out.push({ ...m, rows: [e] });
    }
    return out;
  }, [page]);

  // Completed money in and out per month, over everything that matches (not just the rows shown so far), in paise.
  const totals = useMemo(() => {
    const m = new Map<string, { inn: number; out: number }>();
    for (const x of shown) {
      if (x.tx && x.tx.status !== "COMPLETED") continue;
      const k = monthOf(x).key;
      const e = m.get(k) ?? { inn: 0, out: 0 };
      const p = x.tx ? Math.round(x.tx.amount * 100) : Math.round(x.pay!.amount * 100);
      if (x.tx && directionOf(x.tx, me) === "sent") e.out += p;
      else e.inn += p;
      m.set(k, e);
    }
    return m;
  }, [shown, me]);

  const filtered = query.trim() !== "" || tab !== "all";
  const reset = () => {
    setQuery("");
    setTab("all");
    setLimit(PAGE);
  };
  const tabLabel = TABS.find((x) => x.id === tab)!.label.toLowerCase();

  let status = "Loading";
  if (rows) status = filtered ? `${count(shown.length)} of ${noun(entries.length)}` : noun(entries.length);

  return (
    <>
      <div className="filter">
        <div className="search">
          <label className="sr-only" htmlFor="tx-search">
            Search transactions
          </label>
          <input
            id="tx-search"
            ref={input}
            type="search"
            value={query}
            placeholder="Search note, account, status or amount"
            autoComplete="off"
            aria-keyshortcuts="/"
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setQuery("");
                setLimit(PAGE);
                e.currentTarget.blur();
              } else if (e.key === "Enter") list.current?.querySelector("a")?.focus();
            }}
          />
          <kbd aria-hidden="true">/</kbd>
        </div>
        <div className="tabs" role="group" aria-label="Show">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setLimit(PAGE);
              }}
            >
              {t.label}
              {rows && <span className={`${styles.n} num`}>{count(counts[t.id])}</span>}
            </button>
          ))}
        </div>
      </div>

      <p className={styles.count} aria-live="polite">
        {status}
      </p>

      {failed && (
        <div className={`panel ${styles.state}`} role="alert">
          <h2 className="empty-state-title">We cannot load your transactions</h2>
          <p>Something went wrong on our side. Try again in a moment.</p>
          <div className="actions">
            <button type="button" className="cta cta-quiet" onClick={load}>
              Try again
            </button>
          </div>
        </div>
      )}
      {!failed && !rows && <LedgerSkeleton rows={6} />}
      {rows && entries.length === 0 && (
        <div className={`panel ${styles.state}`}>
          <div className="empty-state">
            <EmptyArt kind="transactions" />
            <h2 className="empty-state-title">Nothing in your statement yet</h2>
            <p>Once you add or send money, each payment is listed here with its date and amount.</p>
            <div className="actions">
              <Link href="/add-money" className="btn">
                Add money
              </Link>
              <Link href="/send" className="btn cta-quiet">
                Send money
              </Link>
            </div>
          </div>
        </div>
      )}
      {rows && entries.length > 0 && shown.length === 0 && (
        <div className={`panel fade-in ${styles.state}`}>
          <div className="empty-state">
            <EmptyArt kind="notfound" />
            <h2 className="empty-state-title">{query.trim() ? "No matches" : tab === "attention" ? "Nothing needs attention" : `No ${tabLabel} transactions`}</h2>
            <p>{query.trim() ? `Nothing matches “${query.trim()}”. Check the spelling, or try a shorter word or part of an amount.` : tab === "attention" ? "Every payment is settled." : "Try another view to see the rest."}</p>
            <div className="actions">
              <button type="button" className="cta cta-quiet" onClick={reset}>
                {query.trim() ? "Clear search" : "Show all"}
              </button>
            </div>
          </div>
        </div>
      )}
      {page.length > 0 && (
        <div ref={list} className={`${styles.statement} ${styles.paper}`}>
          <LedgerTable balance={payments !== null} caption="Statement">
            {groups.flatMap((g) => [
              <tr key={`m-${g.key}`} className={styles.month}>
                <th scope="colgroup" colSpan={payments !== null ? 4 : 3}>
                  <div className={styles.monthline}>
                    <span>{g.label}</span>
                    <span className={styles.totals}>
                      {totals.get(g.key) && (
                        <>
                          {totals.get(g.key)!.inn > 0 && (
                            <span className={styles.in}>
                              In <Money value={totals.get(g.key)!.inn / 100} sign="+" />
                            </span>
                          )}
                          {totals.get(g.key)!.out > 0 && (
                            <span>
                              Out <Money value={totals.get(g.key)!.out / 100} sign="-" />
                            </span>
                          )}
                        </>
                      )}
                    </span>
                  </div>
                </th>
              </tr>,
              ...g.rows.map((e) =>
                e.tx ? <TransactionRow key={e.id} t={e.tx} me={me} short balance={payments !== null ? e.after : undefined} /> : <TopupRow key={e.id} p={e.pay!} short balance={payments !== null ? e.after : undefined} />,
              ),
            ])}
          </LedgerTable>
          {shown.length > page.length && (
            <div className={styles.more}>
              <button type="button" className="cta cta-quiet" onClick={() => setLimit((n) => n + PAGE)}>
                Show {count(Math.min(PAGE, shown.length - page.length))} more
              </button>
              <p className="eyebrow">
                Showing {count(page.length)} of {count(shown.length)}. Search covers all of them.
              </p>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default function TransactionsPage() {
  return (
    <main id="main" className="page">
      <RequireAccount fallback={<LedgerSkeleton rows={6} />}>
        {(a) => (
          <>
            <header className={`grid ${styles.head}`}>
              <div className={styles.headMain}>
                <PageTitle className="page-title">Statement</PageTitle>
                <p className="page-lead">Every payment in and out of your account, newest first, month by month, with the balance after each line.</p>
              </div>
              <div className={`${styles.headSide} no-print`}>
                <p className="label">Balance today</p>
                <p className={styles.today}>
                  <Money value={a.balance} />
                </p>
                <button type="button" className="text-button" onClick={() => window.print()}>
                  Print this statement
                </button>
              </div>
              <p className="print-only">
                {a.accountHolderName}, account {groupAccount(a.accountNumber)}. Printed {formatDate(new Date().toISOString())}.
              </p>
            </header>
            <List account={a} />
          </>
        )}
      </RequireAccount>
    </main>
  );
}
