"use client";

import Link from "next/link";
import { demoBank, SAMPLE_ACCOUNTS } from "@/lib/demoBank";
import { setDemo, useDemo } from "@/lib/demoMode";
import { groupAccount } from "@/lib/money";

/** Clears everything the preview saved on this device, including the remembered account, and goes to the start. */
function startOverData() {
  demoBank.reset();
  try {
    sessionStorage.removeItem("passbook:demo:account");
  } catch {}
}

export function startOver() {
  startOverData();
  window.location.assign("/");
}

/** Switches the demo on for this tab and starts at the beginning. */
export function tryDemo() {
  setDemo(true);
  window.location.assign("/");
}

/** Switches the demo off again, forgetting what was made in it. */
export function leaveDemo() {
  startOverData();
  setDemo(false);
  window.location.assign("/");
}

/** The start page says plainly why this version runs in the browser. Renders nothing when a real bank is connected. */
export default function DemoNotice() {
  const demo = useDemo();
  if (!demo) return null;
  return (
    <section className="notice info demo-notice" aria-labelledby="demo-h">
      <p className="notice-label" id="demo-h">
        Live preview
      </p>
      <p>
        The full bank behind Passbook is not online for this preview, so this version runs inside your browser. Open an account and try all of it: send money, get asked for a code, add money. Nothing is saved: close this tab and everything is gone.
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
