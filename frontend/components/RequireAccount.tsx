"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import type { Account } from "@/lib/types";

/** Renders its children once an account is open; sends a visitor with none back to the start page. */
export default function RequireAccount({ children, fallback }: { children: (account: Account) => React.ReactNode; fallback: React.ReactNode }) {
  const { state, refresh } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (state.phase === "none") router.replace("/");
  }, [state.phase, router]);

  if (state.phase === "ready") return <>{children(state.account)}</>;
  if (state.phase === "error")
    return (
      <div className="notice alert" role="alert">
        <p className="notice-label">We cannot connect right now</p>
        <p>Your account is safe. Check your internet connection and try again in a moment.</p>
        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" className="cta cta-quiet" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      </div>
    );
  return <>{fallback}</>;
}
