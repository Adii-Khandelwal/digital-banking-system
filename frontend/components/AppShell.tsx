"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Avatar from "./Avatar";
import Guilloche from "./Guilloche";
import Icon, { type IconName } from "./Icon";
import LogoMark from "./LogoMark";
import ThemeToggle from "./ThemeToggle";
import { groupAccount } from "@/lib/money";
import { useSession } from "@/lib/session";

const NAV: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: "/account", label: "Account", short: "Account", icon: "home" },
  { href: "/send", label: "Send money", short: "Send money", icon: "send" },
  { href: "/add-money", label: "Add money", short: "Add money", icon: "plus" },
  { href: "/transactions", label: "Transactions", short: "Transactions", icon: "list" },
];

function Brand({ href }: { href: string }) {
  return (
    <Link href={href} prefetch={false} className="logo">
      <LogoMark size={28} />
      <span className="logo-word">Passbook</span>
    </Link>
  );
}

/** Sidebar on a laptop, bottom tab bar on a phone; just a top bar until an account is open. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, signOut } = useSession();
  const account = state.phase === "ready" ? state.account : null;
  const current = (href: string) => (pathname === href || pathname.startsWith(href + "/") ? "page" : undefined);

  const leave = () => {
    signOut();
    router.push("/");
  };

  return (
    <div className={`shell ${account ? "has-nav" : "no-nav"}`}>
      {account && (
        <aside className="sidebar" aria-label="Navigation">
          <div className="sidebar-head">
            <Guilloche className="sidebar-engraving" />
            <Brand href="/account" />
          </div>
          <nav aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} prefetch={false} className="nav-item" aria-current={current(n.href)}>
                <Icon name={n.icon} size={18} />
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="sidebar-foot">
            <div className="who-row">
              <Avatar name={account.accountHolderName} size={38} />
              <div className="who">
                <strong>{account.accountHolderName}</strong>
                <span className="mono muted">{groupAccount(account.accountNumber)}</span>
              </div>
            </div>
            <div className="actions" style={{ margin: 0, justifyContent: "space-between" }}>
              <button type="button" className="text-button" onClick={leave}>
                Switch account
              </button>
              <ThemeToggle />
            </div>
          </div>
        </aside>
      )}

      <div className="content">
        <header className="topbar">
          <div className="topbar-inner">
            <Brand href={account ? "/account" : "/"} />
            <ThemeToggle />
          </div>
        </header>

        {children}

        <footer className="site-foot page" style={{ flex: "none", paddingTop: 20, paddingBottom: account ? "calc(var(--tab-h) + 24px)" : 32 }}>
          <Link href="/status" prefetch={false}>
            Is everything working?
          </Link>
          <Link href="/terms" prefetch={false}>
            Terms
          </Link>
          <Link href="/privacy" prefetch={false}>
            Privacy
          </Link>
          <span>A practice bank. No real money is used.</span>
        </footer>
      </div>

      {account && (
        <nav className="tabbar" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} prefetch={false} aria-current={current(n.href)}>
              <Icon name={n.icon} />
              {n.short}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
