"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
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

      <p className={`eyebrow ${styles.count}`} aria-live="polite">
        {status}
      </p>

      {failed && (
        <div className={styles.state} role="alert">
          <p>We cannot load your transactions right now. Try again in a moment.</p>
          <div className="actions">
            <button type="button" className="cta cta-quiet" onClick={load}>
              Try again
            </button>
          </div>
        </div>
      )}
      {!failed && !rows && <LedgerSkeleton rows={6} />}
      {rows && rows.length === 0 && (
        <div className={styles.state}>
          <p>No transactions yet. Once you add or send money, it will be listed here.</p>
          <div className="actions">
            <Link href="/add-money" className="btn">
              Add money
            </Link>
            <Link href="/send" className="btn cta-quiet">
              Send money
            </Link>
          </div>
        </div>
      )}
      {rows && rows.length > 0 && shown.length === 0 && (
        <div className={styles.state}>
          <p>
            {query.trim() ? `No ${tab === "all" ? "" : tabLabel + " "}transactions match “${query.trim()}”.` : tab === "attention" ? "Nothing needs attention." : `No ${tabLabel} transactions.`}
          </p>
          <div className="actions">
            <button type="button" className="cta cta-quiet" onClick={reset}>
              {query.trim() ? "Clear search" : "Show all"}
            </button>
          </div>
        </div>
      )}
      {page.length > 0 && (
        <div ref={list} className={styles.statement}>
          <LedgerTable>
            {groups.flatMap((g) => [
              <tr key={`m-${g.key}`} className={styles.month}>
                <th scope="colgroup" colSpan={4}>
                  <div className={styles.monthline}>
                    {g.label}
                    <span className="num">{count(g.rows.length)}</span>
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
    <main className="page">
      <PageTitle className="page-title">Transactions</PageTitle>
      <p className="page-lead">Money sent and received, newest first.</p>
      <RequireAccount fallback={<LedgerSkeleton rows={6} />}>{(a) => <List account={a} />}</RequireAccount>
    </main>
  );
}
