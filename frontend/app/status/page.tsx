"use client";

import { useCallback, useEffect, useState } from "react";
import PageTitle from "@/components/PageTitle";
import { Mark } from "@/components/StatusMark";
import Skeleton from "@/components/Skeleton";
import s from "./page.module.css";

interface Health {
  checkedAt: string;
  services: { name: string; up: boolean }[];
}

/** What people do, and which part has to be running for it. */
const AREAS: { label: string; part: string }[] = [
  { label: "Accounts", part: "Account service" },
  { label: "Sending money", part: "Transaction service" },
  { label: "Adding money", part: "Payment service" },
  { label: "Notifications", part: "Notification service" },
  { label: "Safety checks", part: "Fraud detection service" },
];

export default function StatusPage() {
  const [data, setData] = useState<Health | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const check = useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch("/status/health", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as Health);
      setFailed(false);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const up = (name: string) => data?.services.find((x) => x.name === name)?.up ?? false;
  const connected = !!data && up("API gateway");
  const rows = AREAS.map((a) => ({ label: a.label, ok: connected && up(a.part) }));
  const allOk = rows.every((r) => r.ok);
  const bad = failed || (!!data && !allOk);
  const summary = failed || (data && !connected) ? "We cannot connect right now" : data ? (allOk ? "Everything is working" : "Some things are not available right now") : "Checking";

  return (
    <main className="page page-narrow">
      <PageTitle>Is everything working?</PageTitle>
      <p className="page-lead">This page checks every part of the bank when it opens and each time you press the button.</p>

      <p className={`${s.sum}${bad ? " " + s.bad : ""}`} aria-live="polite">
        {summary}
      </p>

      {bad && (
        <div className={`notice alert ${s.note}`} role="alert">
          <p className="notice-label">{failed || !connected ? "We cannot reach the bank" : "Some features will not work yet"}</p>
          <p>{failed || !connected ? "We could not reach the bank, so we do not know what is working. Check your connection, wait a minute and press Check again." : "Anything marked Not available may fail or wait. Try again in a few minutes."}</p>
        </div>
      )}

      {!data && !failed && (
        <div role="status" aria-label="Checking" className={s.list} style={{ marginTop: 12 }}>
          {Array.from({ length: AREAS.length }, (_, i) => (
            <div key={i} className={s.skel}>
              <Skeleton w="45%" h={22} />
            </div>
          ))}
        </div>
      )}

      {data && !failed && (
        <ul className={s.list}>
          {rows.map((r) => (
            <li key={r.label}>
              <span className={s.name}>{r.label}</span>
              <span className={`status${r.ok ? "" : " attention"}`}>
                <Mark shape={r.ok ? "done" : "stopped"} />
                {r.ok ? "Working" : "Not available"}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className={s.foot}>
        <button type="button" className="cta cta-quiet" onClick={() => void check()} disabled={busy}>
          {busy ? "Checking…" : "Check again"}
        </button>
        {data && !failed && <span className="eyebrow">Last checked at {new Date(data.checkedAt).toLocaleTimeString("en-IN")}</span>}
      </div>
    </main>
  );
}
