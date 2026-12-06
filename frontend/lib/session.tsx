"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { isDemo, useDemo } from "./demoMode";
import type { Account } from "./types";

// The preview keeps its own remembered account, so switching between it and a real bank never mixes the two.
// The preview forgets everything when the tab closes, so it remembers its account in session storage, not local storage.
const box = () => (isDemo() ? sessionStorage : localStorage);
const keyName = () => (isDemo() ? "passbook:demo:account" : "passbook:account");

type State = { phase: "loading" } | { phase: "none" } | { phase: "error" } | { phase: "ready"; account: Account };

interface Session {
  state: State;
  /** Remember this account number and load it. */
  open: (accountNumber: string) => Promise<void>;
  /** Re-read the balance. */
  refresh: () => Promise<void>;
  signOut: () => void;
}

const Ctx = createContext<Session | null>(null);

function stored(): string | null {
  try {
    return box().getItem(keyName());
  } catch {
    return null;
  }
}

/** There is no login in the backend: "signed in" means this browser remembers one account number. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const demo = useDemo();
  // The callbacks below read the current account through a ref, so their identity never changes: a page that lists
  // `refresh` in an effect does not re-run it every time the balance updates.
  const current = useRef<State>(state);
  useEffect(() => {
    current.current = state;
  }, [state]);

  const load = useCallback(async (n: string) => {
    try {
      setState({ phase: "ready", account: await api.getAccount(n) });
    } catch (e) {
      // 404/500 from the account service means the number is not (or no longer) an account.
      if (e instanceof ApiError && e.status !== 0) {
        try {
          box().removeItem(keyName());
        } catch {}
        setState({ phase: "none" });
      } else setState({ phase: "error" });
    }
  }, []);

  useEffect(() => {
    const n = stored();
    // Reading browser storage needs the browser, so the first render cannot know; this is the one place it is read.
    // It runs again when the demo is switched on or off, so the page follows without a reload.
    if (n) void load(n);
    else setState({ phase: "none" });
  }, [load, demo]);

  const open = useCallback(async (n: string) => {
    const account = await api.getAccount(n);
    try {
      box().setItem(keyName(), account.accountNumber);
    } catch {}
    setState({ phase: "ready", account });
  }, []);

  const refresh = useCallback(async () => {
    const s = current.current;
    const n = s.phase === "ready" ? s.account.accountNumber : stored();
    if (n) await load(n);
  }, [load]);

  const signOut = useCallback(() => {
    try {
      box().removeItem(keyName());
    } catch {}
    setState({ phase: "none" });
  }, []);

  const value = useMemo<Session>(() => ({ state, open, refresh, signOut }), [state, open, refresh, signOut]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession outside SessionProvider");
  return v;
}

/** For a freshly created account: remember it without a second request. */
export function rememberAccount(a: Account) {
  try {
    box().setItem(keyName(), a.accountNumber);
  } catch {}
}
