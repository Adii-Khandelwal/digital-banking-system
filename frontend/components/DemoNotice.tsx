"use client";

import Link from "next/link";
import { useDemoActions } from "@/components/DemoBar";
import { SAMPLE_ACCOUNTS } from "@/lib/demoBank";
import { DEMO_FORCED } from "@/lib/demoMode";
import { groupAccount } from "@/lib/money";

/** The start page says plainly what the demo is. CSS shows it only while the demo is on (see DemoBar). */
export default function DemoNotice() {
  const { startOver } = useDemoActions();
  return (
    <section className="notice info demo-notice" aria-labelledby="demo-h">
      <p className="notice-label" id="demo-h">
        Demo mode
      </p>
      <p>
        {DEMO_FORCED ? "The full bank behind Passbook is not online for this preview, so this version runs inside your browser." : "You are in demo mode, so everything runs inside your browser."} Open an account and try all of it: send money, get asked for
        a code, add money. Nothing is saved: close this tab and everything is gone.
      </p>
      <p>
        Two accounts are ready to receive money:{" "}
        {SAMPLE_ACCOUNTS.map((a, i) => (
          <span key={a.accountNumber}>
            {i > 0 && ", "}
            {a.accountHolderName}, <span className="num">{groupAccount(a.accountNumber)}</span>
          </span>
        ))}
        . To get asked for a code, send more than nine tenths of your balance in one go. The code appears on screen, with a button to copy it.
      </p>
      <p className="demo-actions">
        <button type="button" className="text-button" onClick={startOver}>
          Start over
        </button>
        <Link href="https://github.com/Adii-Khandelwal/digital-banking-system" className="text-button">
          See the full project
        </Link>
      </p>
    </section>
  );
}
