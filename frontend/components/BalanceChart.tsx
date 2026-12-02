"use client";

import { useId, useMemo, useState } from "react";
import Reveal from "./Reveal";
import { formatMoney } from "@/lib/money";

export interface BalancePoint {
  /** When the balance became this value (ISO local date-time or a Date). */
  at: string | Date;
  balance: number;
}

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const fullFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
const W = 1000; // the plot's own units; it stretches to any width, strokes stay 2px

/**
 * Balance over time as a step line (a balance holds until the next transfer) over a pale area from zero.
 * The start and end are labelled in text; hover, touch or arrow keys read any point; a table is one click away.
 */
export default function BalanceChart({ points, title = "Balance over time", height = 160 }: { points: BalancePoint[]; title?: string; height?: number }) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const [tableOpen, setTableOpen] = useState(false);

  const data = useMemo(() => points.map((p) => ({ t: new Date(p.at).getTime(), v: p.balance, d: new Date(p.at) })).filter((p) => !Number.isNaN(p.t)).sort((a, b) => a.t - b.t), [points]);

  const geo = useMemo(() => {
    if (data.length < 2) return null;
    const H = height;
    const t0 = data[0].t;
    const span = data[data.length - 1].t - t0 || 1;
    const lo = Math.min(0, ...data.map((p) => p.v));
    const hi = Math.max(...data.map((p) => p.v)) * 1.1 || 1;
    const x = (p: { t: number }) => ((p.t - t0) / span) * W;
    const y = (v: number) => H - 2 - ((v - lo) / (hi - lo)) * (H - 10);
    const xy = data.map((p) => [x(p), y(p.v)] as const);
    let line = `M${xy[0][0].toFixed(1)} ${xy[0][1].toFixed(1)}`;
    for (let i = 1; i < xy.length; i++) line += `H${xy[i][0].toFixed(1)}V${xy[i][1].toFixed(1)}`;
    const zero = y(0);
    return { H, xy, line, area: `${line}V${zero.toFixed(1)}H0Z`, zero };
  }, [data, height]);

  if (!geo) return <p className="chart-empty">Your balance history shows here once money has moved in or out.</p>;

  const first = data[0];
  const last = data[data.length - 1];
  const diff = Math.round((last.v - first.v) * 100) / 100;
  const change = diff > 0 ? `Up ${formatMoney(diff)}` : diff < 0 ? `Down ${formatMoney(-diff)}` : "No change";
  const summary = `${title}: ${formatMoney(first.v)} on ${dayFmt.format(first.d)}, ${formatMoney(last.v)} on ${dayFmt.format(last.d)}. ${change}.`;

  const pick = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 1; i < geo.xy.length; i++) if (Math.abs(geo.xy[i][0] - px) < Math.abs(geo.xy[best][0] - px)) best = i;
    setActive(best);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const n = data.length - 1;
    const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    if (e.key in step) setActive((a) => Math.max(0, Math.min(n, (a ?? (step[e.key] > 0 ? -1 : n + 1)) + step[e.key])));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n);
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  };

  const at = active !== null ? { p: data[active], x: (geo.xy[active][0] / W) * 100, y: (geo.xy[active][1] / geo.H) * 100 } : null;
  const dot = (i: number, cls = "") => <span className={`chart-dot ${cls}`} style={{ left: `${(geo.xy[i][0] / W) * 100}%`, top: `${(geo.xy[i][1] / geo.H) * 100}%` }} aria-hidden="true" />;

  return (
    <figure className="chart" aria-labelledby={`${id}-t`}>
      <figcaption className="chart-head">
        <span className="chart-title" id={`${id}-t`}>
          {title}
        </span>
        <span className={`chart-change${diff > 0 ? " up" : ""}`}>{change}</span>
      </figcaption>

      <div className="chart-ends" aria-hidden="true">
        <div>
          <span className="chart-ends-label">{dayFmt.format(first.d)}</span>
          <span className="chart-ends-value">{formatMoney(first.v)}</span>
        </div>
        <div className="end">
          <span className="chart-ends-label">{dayFmt.format(last.d)}</span>
          <span className="chart-ends-value">{formatMoney(last.v)}</span>
        </div>
      </div>

      <div
        className="chart-plot"
        style={{ height: geo.H }}
        tabIndex={0}
        role="group"
        aria-label={`${summary} Use the arrow keys to read each change.`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <svg viewBox={`0 0 ${W} ${geo.H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="chart-fill-top" />
              <stop offset="1" className="chart-fill-bottom" />
            </linearGradient>
          </defs>
          <line className="chart-base" x1="0" x2={W} y1={geo.zero} y2={geo.zero} vectorEffect="non-scaling-stroke" />
          <path className="chart-area" d={geo.area} fill={`url(#${id}-g)`} />
          <path className="chart-line" d={geo.line} vectorEffect="non-scaling-stroke" />
        </svg>
        {dot(0, "is-end")}
        {dot(data.length - 1, "is-end")}
        {at && (
          <>
            <span className="chart-cross" style={{ left: `${at.x}%` }} aria-hidden="true" />
            {dot(active!, "is-active")}
            <span className={`chart-tip${at.x < 18 ? " left" : at.x > 82 ? " right" : ""}`} style={{ left: `${at.x}%` }} aria-hidden="true">
              <strong>{formatMoney(at.p.v)}</strong>
              <span>{fullFmt.format(at.p.d)}</span>
            </span>
          </>
        )}
        <span className="sr-only" aria-live="polite">
          {at ? `${formatMoney(at.p.v)}, ${fullFmt.format(at.p.d)}` : ""}
        </span>
      </div>

      <div className="chart-table">
        <button type="button" className="chart-table-toggle" aria-expanded={tableOpen} aria-controls={`${id}-table`} onClick={() => setTableOpen((v) => !v)}>
          Show as a table
        </button>
        <Reveal open={tableOpen} id={`${id}-table`}>
        <table>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col" className="r">
                Balance
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((p, i) => (
              <tr key={i}>
                <td>{fullFmt.format(p.d)}</td>
                <td className="r mono">{formatMoney(p.v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </Reveal>
      </div>
    </figure>
  );
}
