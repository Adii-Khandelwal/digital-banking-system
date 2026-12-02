"use client";

import { useCallback, useEffect, useState } from "react";
import SuccessMark from "@/components/SuccessMark";
import PageTitle from "@/components/PageTitle";
import { Mark } from "@/components/StatusMark";
import Skeleton from "@/components/Skeleton";
import s from "./page.module.css";

interface Health {
  checkedAt: string;
  services: { name: string; up: boolean }[];
}

/** What people do, and which part has to be running for it. */
const AREAS: { label: string; part: string; about: string }[] = [
  { label: "Accounts", part: "Account service", about: "Opening your account and showing your balance." },
  { label: "Sending money", part: "Transaction service", about: "Sending money to other accounts." },
  { label: "Adding money", part: "Payment service", about: "Adding money with a card." },
  { label: "Notifications", part: "Notification service", about: "Messages about your account." },
  { label: "Safety checks", part: "Fraud detection service", about: "Checks on each transfer before it is sent." },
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
  const rows = AREAS.map((a) => ({ label: a.label, about: a.about, ok: connected && up(a.part) }));
  const allOk = rows.every((r) => r.ok);
  const bad = failed || (!!data && !allOk);
  const summary = failed || (data && !connected) ? "We cannot connect right now" : data ? (allOk ? "Everything is working" : "Some things are not available right now") : "Checking";

  return (
    <main className="page page-narrow">
      <PageTitle>Is everything working?</PageTitle>
      <p className="page-lead">We check every part of the bank when this page opens and each time you press the button.</p>

      <section className={`panel fade-in ${s.sum}${bad ? " " + s.bad : ""}`} aria-live="polite">
        {!data && !failed ? <span className={s.pending} aria-hidden="true" /> : bad ? <span className={s.stop} aria-hidden="true" /> : <SuccessMark size={48} label="All good" />}
        <div>
          <p className={s.summary}>{summary}</p>
          <p className={s.when}>{data && !failed ? `Last checked at ${new Date(data.checkedAt).toLocaleTimeString("en-IN")}` : failed ? "Not checked yet" : "One moment"}</p>
        </div>
        <button type="button" className="cta cta-quiet" onClick={() => void check()} disabled={busy}>
          {busy ? "Checking…" : "Check again"}
        </button>
      </section>

      {bad && (
        <div className={`notice alert ${s.note}`} role="alert">
          <p className="notice-label">{failed || !connected ? "We cannot reach the bank" : "Some features will not work yet"}</p>
          <p>{failed || !connected ? "We could not reach the bank, so we do not know what is working. Check your connection, wait a minute and press Check again." : "Anything marked Not available may fail or wait. Try again in a few minutes."}</p>
        </div>
      )}

      {!data && !failed && (
        <div role="status" aria-label="Checking" className={`panel ${s.list}`}>
          {Array.from({ length: AREAS.length }, (_, i) => (
            <div key={i} className={s.skel}>
              <Skeleton w="45%" h={22} />
            </div>
          ))}
        </div>
      )}

      {data && !failed && (
        <ul className={`panel list-enter ${s.list}`}>
          {rows.map((r) => (
            <li key={r.label}>
              <span className={s.name}>
                {r.label}
                <span className={s.role}>{r.about}</span>
              </span>
              <span className={`status${r.ok ? "" : " attention"}`}>
                <Mark shape={r.ok ? "done" : "stopped"} />
                {r.ok ? "Working" : "Not available"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
