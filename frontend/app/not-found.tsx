import Link from "next/link";
import StatePage from "@/components/StatePage";

const WHERE = [
  { href: "/account", label: "Your account", about: "Balance and recent activity" },
  { href: "/send", label: "Send money", about: "Pay another account" },
  { href: "/add-money", label: "Add money", about: "Put practice money in your account" },
  { href: "/transactions", label: "Statement", about: "Everything you sent and received" },
  { href: "/", label: "Start page", about: "Open an account, or open yours" },
];

export default function NotFound() {
  return (
    <StatePage label="Page not found" title="We cannot find that page." seed="not-found">
      <p>There is nothing at this address. The link may be mistyped or out of date. Try one of these instead.</p>
      <ul className="state-links">
        {WHERE.map((w) => (
          <li key={w.href}>
            <Link href={w.href}>
              {w.label}
              <span>{w.about}</span>
            </Link>
          </li>
        ))}
      </ul>
    </StatePage>
  );
}
