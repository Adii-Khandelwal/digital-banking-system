import type { Metadata } from "next";
import Link from "next/link";
import StatePage from "@/components/StatePage";

export const metadata: Metadata = { title: "No connection" };

export default function Offline() {
  return (
    <StatePage label="No connection" title="You are offline." seed="offline" kind="waiting">
      <p>We cannot reach the bank because this device has no internet. Nothing is lost. Any transfer you already started carries on without you, and its result will be on your statement when you are back.</p>
      <div className="actions">
        <Link href="/account" className="cta">
          Try again
        </Link>
      </div>
    </StatePage>
  );
}
