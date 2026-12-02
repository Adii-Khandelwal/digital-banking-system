"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon, { type IconName } from "./Icon";
import OfflineNotice from "./OfflineNotice";
import ThemeToggle from "./ThemeToggle";
import Wordmark from "./Wordmark";
import { leaveDemo, startOver, tryDemo } from "./DemoNotice";
import { DEMO_FORCED, useDemo } from "@/lib/demoMode";
import { groupAccount } from "@/lib/money";
import { useSession } from "@/lib/session";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/account", label: "Home", icon: "home" },
  { href: "/send", label: "Send", icon: "send" },
  { href: "/transactions", label: "Statement", icon: "list" },
  { href: "/add-money", label: "Add money", icon: "plus" },
];

/** A quiet top bar everywhere; once an account is open, the four places also sit in a bar at the foot of a phone. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, signOut } = useSession();
  const demo = useDemo();
  const account = state.phase === "ready" ? state.account : null;
  const current = (href: string) => (pathname === href || pathname.startsWith(href + "/") ? "page" : undefined);
  const focus = pathname === "/send"; // sending is a focus task: nothing but the way out

  const leave = () => {
    signOut();
    router.push("/");
  };

  return (
    <div className={`shell ${account ? "has-nav" : "no-nav"}${focus ? " is-focus" : ""}`}>
      <a href="#main" className="skip-link">
        Skip to the page
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href={account ? "/account" : "/"} prefetch={false} className="logo" aria-label="Passbook, home">
            <Wordmark />
          </Link>
          {account && !focus && (
            <nav className="topnav" aria-label="Main">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} prefetch={false} aria-current={current(n.href)}>
                  {n.label}
                </Link>
              ))}
            </nav>
          )}
          <div className="topbar-end">
            {account && (
              <Link href="/account" prefetch={false} className="acct-chip" aria-label={`Account ${groupAccount(account.accountNumber)}`}>
                <span className="acct-chip-box">
                  <span className="acct-chip-label">No.</span>
                  <span className="acct-chip-full">{groupAccount(account.accountNumber)}</span>
                  <span className="acct-chip-short">{account.accountNumber.slice(-4)}</span>
                </span>
              </Link>
            )}
            {account && !focus && (
              <button type="button" className="text-button top-switch" onClick={leave}>
                Switch account
              </button>
            )}
            {focus && (
              <Link href="/account" prefetch={false} className="text-button">
                Close
              </Link>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      {demo ? (
        <p className="demo-bar">
          <span>Live preview: the full bank is not online, so this runs in your browser. Nothing is saved: closing this tab clears it.</span>
          <button type="button" className="text-button" onClick={startOver}>
            Start over
          </button>
          {!DEMO_FORCED && (
            <button type="button" className="text-button" onClick={leaveDemo}>
              Leave the demo
            </button>
          )}
        </p>
      ) : (
        pathname === "/" && (
          <p className="demo-bar">
            <span>Just looking? Try a demo that runs in your browser. Nothing is saved.</span>
            <button type="button" className="cta cta-quiet" onClick={tryDemo}>
              Try the demo
            </button>
          </p>
        )
      )}
      <OfflineNotice />
      <div className="content">
        <ViewTransition default="none" enter="page-in" exit="page-out">
          {children}
        </ViewTransition>

        <footer className="site-foot">
          <div className="site-foot-inner">
            <span>Passbook is a practice bank. No real money is used.</span>
            {!demo && (
              <Link href="/status" prefetch={false}>
                Is everything working?
              </Link>
            )}
            <Link href="/terms" prefetch={false}>
              Terms
            </Link>
            <Link href="/privacy" prefetch={false}>
              Privacy
            </Link>
          </div>
        </footer>
      </div>

      {account && !focus && (
        <nav className="tabbar" aria-label="Quick links">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} prefetch={false} aria-current={current(n.href)}>
              <Icon name={n.icon} />
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
