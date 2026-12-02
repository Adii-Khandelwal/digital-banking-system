import type { Shape, StatusInfo } from "@/lib/status";

/** One small glyph per state, drawn on a 12px grid: a half-filled circle for held, a tick for done, a bang for a code, a turned arrow for refunded, a square for stopped. */
export function Mark({ shape }: { shape: Shape }) {
  return (
    <svg className={`mark ${shape}`} viewBox="0 0 12 12" width="14" height="14" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {shape === "done" && <path d="M2.2 6.6l2.6 2.6 5-6" strokeWidth="1.9" />}
      {shape === "held" && (
        <>
          <circle cx="6" cy="6" r="4.6" />
          <path d="M6 1.4a4.6 4.6 0 010 9.2z" fill="currentColor" stroke="none" />
        </>
      )}
      {shape === "active" && (
        <>
          <circle cx="6" cy="6" r="4.6" />
          <circle cx="6" cy="6" r="1.9" fill="currentColor" stroke="none" />
        </>
      )}
      {shape === "waiting" && <circle cx="6" cy="6" r="4.6" strokeDasharray="1.6 2.2" />}
      {shape === "code" && <path d="M6 2v5M6 9.9v.1" strokeWidth="2" />}
      {shape === "refunded" && <path d="M2.4 2.4v2.9h2.9M2.7 5.3A4.2 4.2 0 116 10.2" />}
      {shape === "stopped" && <rect x="2.6" y="2.6" width="6.8" height="6.8" fill="currentColor" stroke="none" />}
    </svg>
  );
}

/** A glyph and a word; the hue only adds to them. */
export default function StatusMark({ info }: { info: StatusInfo }) {
  return (
    <span className={`status tone-${info.tone}`}>
      <Mark shape={info.shape} />
      {info.label}
    </span>
  );
}
