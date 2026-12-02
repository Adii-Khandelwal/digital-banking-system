"use client";

import { useRef, useState } from "react";
import Guilloche, { Microprint } from "./Guilloche";
import Icon from "./Icon";
import { Mark } from "./StatusMark";
import { Balance } from "./Money";
import { engravingUrl } from "@/lib/guilloche";
import { formatDate, groupAccount } from "@/lib/money";

export interface PassbookCardProps {
  number: string;
  holder: string;
  kind: string;
  balance: number;
  issued?: string | null;
  statusLabel?: string;
  stopped?: boolean;
  /** An id prefix so two cards on a page do not share microprint paths. */
  uid?: string;
  /** Print this instead of a balance (the start page shows a sample). */
  children?: React.ReactNode;
}

function CopyNumber({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy-account passbook-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {}
      }}
    >
      <span className="passbook-number">{groupAccount(value)}</span>
      <Icon name={done ? "check" : "copy"} size={16} />
      {done && (
        <span className="passbook-copied" aria-hidden="true">
          Copied
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {done ? "Copied" : "Copy account number"}
      </span>
    </button>
  );
}

/**
 * The account as an object: a deep teal cover, its own engraving drawn from the account number, microprint in the margin,
 * and a brass foil that catches the light as the pointer moves. The foil moves with transform only, and only for a fine pointer.
 */
export default function PassbookCard({ number, holder, kind, balance, issued, statusLabel, stopped, uid = "pb", children }: PassbookCardProps) {
  const ref = useRef<HTMLElement>(null);
  const raf = useRef(0);

  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const el = ref.current;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty("--px", x.toFixed(3));
      el.style.setProperty("--py", y.toFixed(3));
    });
  };
  const leave = () => {
    cancelAnimationFrame(raf.current);
    ref.current?.style.removeProperty("--px");
    ref.current?.style.removeProperty("--py");
  };

  return (
    <section ref={ref} className="passbook" aria-label="Your account" onPointerMove={move} onPointerLeave={leave}>
      <Guilloche variant="band" seed={number} />
      <Guilloche variant="rosette" seed={number} />
      <div className="foil" aria-hidden="true" style={{ maskImage: engravingUrl("rosette", number, 0.7, 1.4), WebkitMaskImage: engravingUrl("rosette", number, 0.7, 1.4) }}>
        <span className="foil-sheen" />
      </div>
      <Microprint id={`${uid}-mp-top`} className="microprint-top" />
      <Microprint id={`${uid}-mp-bottom`} className="microprint-bottom" />

      <p className="passbook-kind">{kind}</p>
      <h1 className="passbook-holder">{holder}</h1>
      <p className="passbook-label">Available balance</p>
      <Balance value={balance} />
      <div className="passbook-meta">
        <CopyNumber value={number} />
        {issued && <p className="passbook-issued">Issued {formatDate(issued)}</p>}
        {statusLabel && (
          <span className={`passbook-state${stopped ? " is-stopped" : ""}`}>
            <Mark shape={stopped ? "stopped" : "done"} />
            {statusLabel}
          </span>
        )}
      </div>
      {children && <div className="passbook-actions">{children}</div>}
    </section>
  );
}
