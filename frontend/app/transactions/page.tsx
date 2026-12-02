"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import EmptyArt from "@/components/EmptyArt";
import PageTitle from "@/components/PageTitle";
import RequireAccount from "@/components/RequireAccount";
import { LedgerSkeleton } from "@/components/Skeleton";
import TransactionRow, { LedgerTable, counterparty, directionOf } from "@/components/TransactionRow";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import { matchesAll } from "@/lib/searchMatch";
import { transactionStatus } from "@/lib/status";
import type { Account, Transaction } from "@/lib/types";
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

const time = (t: Transaction) => (t.createdAt ? new Date(t.createdAt).getTime() || 0 : 0);

const inTab = (t: Transaction, id: Tab, me: string) => id === "all" || (id === "attention" ? transactionStatus(t.status).attention : directionOf(t, me) === id);

/** Month heading text and a sortable key; undated rows go last. */
function monthOf(t: Transaction): { key: string; label: string } {
  const ms = time(t);
  if (!ms) return { key: "none", label: "No date" };
  const d = new Date(ms);
  return { key: `${d.getFullYear()}-${d.getMonth()}`, label: monthFmt.format(d) };
}

function List({ account }: { account: Account }) {
  const me = account.accountNumber;
  const [rows, setRows] = useState<Transaction[] | null>(null);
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
      .then((r) => setRows([...r].sort((a, b) => time(b) - time(a))))
      .catch(() => setFailed(true));
  }, [me]);

  useEffect(() => {
    load();
  }, [load]);

  // Rows that match the search; the tab counts are taken from these so they always add up with what is listed.
  const matching = useMemo(() => {
    if (!rows) return [];
    if (!query.trim()) return rows;
    return rows.filter((t) => matchesAll([t.description ?? "", counterparty(t, me), transactionStatus(t.status).label, formatMoney(t.amount), t.referenceNumber ?? ""].join(" "), query));
  }, [rows, query, me]);

  const counts = useMemo(() => Object.fromEntries(TABS.map((x) => [x.id, matching.filter((t) => inTab(t, x.id, me)).length])) as Record<Tab, number>, [matching, me]);
  const shown = useMemo(() => matching.filter((t) => inTab(t, tab, me)), [matching, tab, me]);
  const page = shown.slice(0, limit);

  const groups = useMemo(() => {
    const out: { key: string; label: string; rows: Transaction[] }[] = [];
    for (const t of page) {
      const m = monthOf(t);
      const last = out[out.length - 1];
      if (last && last.key === m.key) last.rows.push(t);
      else out.push({ ...m, rows: [t] });
    }
    return out;
  }, [page]);

  // Completed money in and out per month, over everything that matches (not just the rows shown so far), in paise.
  const totals = useMemo(() => {
    const m = new Map<string, { inn: number; out: number }>();
    for (const t of shown) {
      if (t.status !== "COMPLETED") continue;
      const k = monthOf(t).key;
      const e = m.get(k) ?? { inn: 0, out: 0 };
      const p = Math.round(t.amount * 100);
      if (directionOf(t, me) === "sent") e.out += p;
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
  if (rows) status = filtered ? `${count(shown.length)} of ${noun(rows.length)}` : noun(rows.length);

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
      {rows && rows.length === 0 && (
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
      {rows && rows.length > 0 && shown.length === 0 && (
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
          <LedgerTable>
            {groups.flatMap((g) => [
              <tr key={`m-${g.key}`} className={styles.month}>
                <th scope="colgroup" colSpan={4}>
                  <div className={styles.monthline}>
                    <span>{g.label}</span>
                    <span className={styles.totals}>
                      {totals.get(g.key) && (
                        <>
                          {totals.get(g.key)!.inn > 0 && <span className={styles.in}>In +{formatMoney(totals.get(g.key)!.inn / 100)}</span>}
                          {totals.get(g.key)!.out > 0 && <span>Out −{formatMoney(totals.get(g.key)!.out / 100)}</span>}
                        </>
                      )}
                    </span>
                  </div>
                </th>
              </tr>,
              ...g.rows.map((t) => <TransactionRow key={t.id} t={t} me={me} short />),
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
      <PageTitle className="page-title">Transactions</PageTitle>
      <p className="page-lead">Every payment in and out of your account, newest first, grouped by month.</p>
      <RequireAccount fallback={<LedgerSkeleton rows={6} />}>{(a) => <List account={a} />}</RequireAccount>
    </main>
  );
}
