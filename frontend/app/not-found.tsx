import Link from "next/link";
import EmptyArt from "@/components/EmptyArt";
import s from "./not-found.module.css";

const WHERE = [
  { href: "/account", label: "Your account", about: "Your balance and recent activity" },
  { href: "/send", label: "Send money", about: "Pay another account" },
  { href: "/add-money", label: "Add money", about: "Put practice money in your account" },
  { href: "/transactions", label: "Transactions", about: "Everything you sent and received" },
  { href: "/", label: "Start page", about: "Open an account or open yours with its number" },
];

export default function NotFound() {
  return (
    <main className={`page page-narrow ${s.nf}`}>
      <div className={`empty-state ${s.top} fade-in`}>
        <EmptyArt kind="notfound" size={200} />
        <h1 className={s.title}>We cannot find that page</h1>
        <p>There is nothing at this address. The link may be mistyped or out of date. Try one of these instead.</p>
      </div>
      <ul className={`panel list-enter ${s.links}`}>
        {WHERE.map((w) => (
          <li key={w.href}>
            <Link href={w.href}>
              <span className={s.label}>{w.label}</span>
              <span className={s.about}>{w.about}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
