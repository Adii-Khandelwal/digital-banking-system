"use client";

import { usePathname, useRouter } from "next/navigation";
import { demoBank } from "@/lib/demoBank";
import { DEMO_FORCED, setDemo, useDemo } from "@/lib/demoMode";
import { useSession } from "@/lib/session";

/** The three things a visitor can do with the demo. None of them reloads the page. */
export function useDemoActions() {
  const router = useRouter();
  const { signOut } = useSession();
  const forget = () => {
    demoBank.reset();
    try {
      sessionStorage.removeItem("passbook:demo:account");
    } catch {}
  };
  return {
    enter: () => {
      setDemo(true);
      window.scrollTo(0, 0);
    },
    leave: () => {
      forget();
      setDemo(false);
      router.push("/");
    },
    startOver: () => {
      forget();
      signOut();
      router.push("/");
    },
  };
}

/**
 * Says clearly that the demo is on, at the top of every page, with a switch to turn it off (and on, from the start page).
 * Which words and which switch position show is decided by CSS from `data-demo` on <html>, which a script sets before the
 * first paint, so there is no flash of the wrong state.
 */
export default function DemoBar() {
  const demo = useDemo();
  const home = usePathname() === "/";
  const { enter, leave, startOver } = useDemoActions();
  return (
    <div className={`demo-bar${home ? " is-home" : ""}`} role="region" aria-label="Demo mode">
      <button type="button" role="switch" aria-checked={demo} aria-label="Demo mode" className="demo-switch" disabled={DEMO_FORCED} title={DEMO_FORCED ? "This version is always a demo" : undefined} onClick={demo ? leave : enter}>
        <span className="demo-track" aria-hidden="true">
          <span className="demo-knob" />
        </span>
      </button>
      <div className="demo-words">
        <strong className="demo-tag">
          <span className="on-only">Demo mode on</span>
          <span className="off-only">Demo mode</span>
        </strong>
        <span className="demo-text">
          <span className="on-only">{DEMO_FORCED ? "The full bank is not online, so this runs in your browser. Nothing is saved." : "A practice run inside your browser. Nothing is saved: closing this tab clears it."}</span>
          <span className="off-only">Try everything with no account and nothing saved.</span>
        </span>
      </div>
      <button type="button" className="text-button on-only" onClick={startOver}>
        Start over
      </button>
    </div>
  );
}
