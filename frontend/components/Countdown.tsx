"use client";

import { useEffect, useState } from "react";
import { clock } from "@/lib/transferCopy";

/**
 * A calm countdown: the time left as m:ss, and a thin rule that shortens by transform. Nothing flashes.
 * `since` is the zone-less local date-time the services send. The time is "about": it is the server's rule, read on this clock.
 */
export default function Countdown({ since, seconds, label, expired }: { since: string | null; seconds: number; label: string; expired: string }) {
  const [now, setNow] = useState<number | null>(null); // null until mounted, so the server and first client render match
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const start = since ? new Date(since).getTime() : NaN;
  if (now === null || Number.isNaN(start)) return null;
  const left = seconds - (now - start) / 1000;
  const over = left <= 0;
  return (
    <div className="countdown" role="timer" aria-label={over ? expired : `${label}: about ${clock(left)} left`}>
      <p className="countdown-line" aria-hidden="true">
        <span className="label">{over ? expired : label}</span>
        {!over && <span className="countdown-time">about {clock(left)}</span>}
      </p>
      <span className="countdown-rule" aria-hidden="true">
        <i style={{ transform: `scaleX(${over ? 0 : Math.min(1, left / seconds)})` }} />
      </span>
    </div>
  );
}
