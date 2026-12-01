import Link from "next/link";
import PageTitle from "@/components/PageTitle";
import s from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={`page page-narrow ${s.nf}`}>
      <PageTitle>Page not found</PageTitle>
      <p className="page-lead">There is nothing at this address. The link may be mistyped or out of date.</p>
      <ul className={s.links}>
        <li>
          <Link href="/account">Your account</Link>
        </li>
        <li>
          <Link href="/send">Send money</Link>
        </li>
        <li>
          <Link href="/transactions">Transactions</Link>
        </li>
        <li>
          <Link href="/">Start page</Link>
        </li>
      </ul>
    </main>
  );
}
