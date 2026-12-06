import { useSyncExternalStore } from "react";

// The demo has no bank behind it: the whole app runs inside the browser instead (lib/demoBank.ts).
// It is on when a visitor presses "Try the demo" on the start page (remembered for this tab only), or for a whole build:
// next.config.ts turns it on for a Vercel build with no GATEWAY_URL, and NEXT_PUBLIC_DEMO=true does it locally.
export const DEMO_FORCED = process.env.NEXT_PUBLIC_DEMO === "true";
const FLAG = "passbook:demo";
const EVENT = "passbook:demo-change";

export function isDemo(): boolean {
  if (DEMO_FORCED) return true;
  try {
    return sessionStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

export function setDemo(on: boolean) {
  try {
    if (on) sessionStorage.setItem(FLAG, "1");
    else sessionStorage.removeItem(FLAG);
  } catch {}
  if (!DEMO_FORCED) {
    if (on) document.documentElement.setAttribute("data-demo", "1");
    else document.documentElement.removeAttribute("data-demo");
  }
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

/** The server and the first client render use the build-time value, so they always agree; the tab's choice follows. */
export const useDemo = () => useSyncExternalStore(subscribe, isDemo, () => DEMO_FORCED);
