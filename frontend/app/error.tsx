"use client";

import Link from "next/link";
import StatePage from "@/components/StatePage";

/** Shown when a page breaks while it is being drawn. Says what happened, that money is safe, and what to do. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <StatePage label="Something went wrong" title="This page could not be shown." seed="error" kind="waiting">
      <p>The fault is on our side, not yours, and it does not change your balance. Try the page again. If it keeps happening, come back in a little while.</p>
      <div className="actions">
        <button type="button" className="cta" onClick={reset}>
          Try again
        </button>
        <Link href="/account" className="text-button">
          Go to your account
        </Link>
      </div>
    </StatePage>
  );
}
