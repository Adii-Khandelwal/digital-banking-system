import Link from "next/link";
import { Money } from "./Money";
import StatusMark from "./StatusMark";
import { formatDate, formatMoney, groupAccount } from "@/lib/money";
import styles from "./TransactionRow.module.css";
import { paymentStatus, transactionStatus } from "@/lib/status";
import type { Payment, Transaction } from "@/lib/types";

export type Direction = "sent" | "received";
export const directionOf = (t: Transaction, me: string): Direction => (t.senderAccountNumber === me ? "sent" : "received");

/** The word and the sign both say which way the money went, so the amount never relies on colour. */
export function amountText(t: Transaction, me: string): string {
  return `${directionOf(t, me) === "sent" ? "−" : "+"}${formatMoney(t.amount)}`;
}

export function counterparty(t: Transaction, me: string): string {
  return directionOf(t, me) === "sent" ? `To ${groupAccount(t.receiverAccountNumber)}` : `From ${groupAccount(t.senderAccountNumber)}`;
}

const shortFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

/** "1 Dec, 6:20 pm": for rows that already sit under a month heading. */
export function shortDateTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : shortFmt.format(d);
}

/** A statement: a ruled table on a laptop (see .ledger-table), stacked lines on a phone. `balance` adds the running balance column. */
export function LedgerTable({ children, balance, caption }: { children: React.ReactNode; balance?: boolean; caption?: string }) {
  return (
    <table className="ledger-table">
      {caption && <caption className="sr-only">{caption}</caption>}
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Details</th>
          <th scope="col" className="r">
            Amount
          </th>
          {balance && (
            <th scope="col" className="r">
              Balance
            </th>
          )}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export function LedgerRow({
  href,
  date,
  title,
  sub,
  value,
  sign,
  amountWord,
  status,
  voided,
  incoming,
  balance,
}: {
  href?: string;
  date: string;
  title: string;
  sub: string;
  value: number;
  sign: "+" | "-" | "none";
  amountWord?: string;
  status?: React.ReactNode;
  /** The amount never moved: draw it struck through. */
  voided?: boolean;
  /** Money came in: the amount takes the positive colour (the sign and hidden word already say it). */
  incoming?: boolean;
  /** The balance after this line; the column shows only when given. */
  balance?: number;
}) {
  return (
    <tr>
      <td className="c-date cell-date">{date}</td>
      <td className="c-details">
        <div className="lead-line">
          {href ? (
            <Link href={href} prefetch={false} className={`row-link cell-title ${styles.link}`} title={title}>
              <span className={styles.clamp}>{title}</span>
            </Link>
          ) : (
            <span className={`cell-title ${styles.clamp}`} title={title}>
              {title}
            </span>
          )}
          <span className="leader" aria-hidden="true" />
        </div>
        <span className="cell-sub">
          <span className="num">{sub}</span>
          {status}
        </span>
      </td>
      <td className={`c-amount amount r${voided ? " " + styles.void : incoming ? " in" : ""}`}>
        {amountWord && <span className="sr-only">{amountWord} </span>}
        <Money value={value} sign={sign} />
      </td>
      {balance !== undefined && (
        <td className="c-balance amount r">
          <span className="sr-only">Balance after: </span>
          <Money value={balance} />
        </td>
      )}
    </tr>
  );
}

export default function TransactionRow({ t, me, short, balance }: { t: Transaction; me: string; short?: boolean; balance?: number }) {
  const dir = directionOf(t, me);
  return (
    <LedgerRow
      href={`/transactions/${t.id}`}
      date={short ? shortDateTime(t.createdAt) : formatDate(t.createdAt)}
      title={t.description?.trim() || (dir === "sent" ? "Money sent" : "Money received")}
      sub={counterparty(t, me)}
      value={t.amount}
      sign={dir === "sent" ? "-" : "+"}
      amountWord={dir === "sent" ? "Sent" : "Received"}
      status={<StatusMark info={transactionStatus(t.status)} />}
      voided={t.status === "FAILED" || t.status === "FLAGGED"}
      incoming={dir === "received" && t.status === "COMPLETED"}
      balance={balance}
    />
  );
}

/** A completed top-up, listed on the statement because it moved the balance. */
export function TopupRow({ p, short, balance }: { p: Payment; short?: boolean; balance?: number }) {
  return (
    <LedgerRow
      date={short ? shortDateTime(p.createdAt) : formatDate(p.createdAt)}
      title="Money added"
      sub="Added to your account"
      value={p.amount}
      sign="+"
      amountWord="Received"
      status={<StatusMark info={paymentStatus("COMPLETED")} />}
      incoming
      balance={balance}
    />
  );
}
