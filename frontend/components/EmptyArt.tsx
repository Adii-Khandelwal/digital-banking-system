/*
 * Small line drawings for empty and not-found states. One style for all: 1.5px ink lines with round ends,
 * a pale ground, one brass detail. Decorative unless given a label; the words beside it carry the meaning.
 */

import Guilloche from "./Guilloche";

export type EmptyKind = "transactions" | "topups" | "waiting" | "notfound";

const ART: Record<EmptyKind, React.ReactNode> = {
  // An open passbook with nothing written in it, and a ribbon marking the page.
  transactions: (
    <>
      <path className="ea-ink" d="M80 30C66 24 44 24 30 28v64c14-4 36-4 50 2zM80 30c14-6 36-6 50-2v64c-14-4-36-4-50 2zM80 30v64" />
      <path className="ea-faint" d="M40 44h30M40 54h30M40 64h30M40 74h20M90 44h30M90 54h30M90 64h22" />
      <path className="ea-warm" d="M110 26v24l5-5 5 5V26" />
    </>
  ),
  // A coin about to go into a card.
  topups: (
    <>
      <rect className="ea-ink" x="34" y="54" width="92" height="46" rx="8" />
      <path className="ea-faint" d="M46 88h22M46 80h14" />
      <path className="ea-warm" d="M34 66h92" />
      <path className="ea-ink" d="M64 54h32" strokeWidth="3" />
      <circle className="ea-ink" cx="80" cy="28" r="14" />
      <path className="ea-warm" d="M75 22h11M75 26.5h11M78 22c7 0 7 9 0 9h-2l8 7" />
      <path className="ea-faint" d="M80 45v4" />
    </>
  ),
  // An empty tray with a tick above it: nothing is waiting.
  waiting: (
    <>
      <path className="ea-ink" d="M36 70l12-24h64l12 24v26a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6zM36 70h24a20 9 0 0 0 40 0h24" />
      <circle className="ea-warm" cx="80" cy="26" r="12" />
      <path className="ea-warm" d="M74.5 26.5l4 4 7.5-8" />
    </>
  ),
  // A page with a magnifier over a blank line.
  notfound: (
    <>
      <rect className="ea-ink" x="44" y="20" width="58" height="76" rx="6" />
      <path className="ea-faint" d="M54 36h38M54 46h38M54 56h22" />
      <circle className="ea-ink ea-lens" cx="100" cy="74" r="16" />
      <path className="ea-faint" d="M93 74h14" strokeDasharray="2 4" />
      <path className="ea-warm" d="M111.5 85.5L124 98" strokeWidth="3" />
    </>
  ),
};

/** An engraved seal (a rosette drawn from the kind) with a small line drawing in its medallion; `bare` leaves out the rosette when a larger engraving sits behind it. The words beside it carry the meaning. */
export default function EmptyArt({ kind, size = 160, label, bare }: { kind: EmptyKind; size?: number; label?: string; bare?: boolean }) {
  const box = Math.round(size * 0.75);
  return (
    <span className="empty-art empty-seal" style={{ width: box, height: box }} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {!bare && <Guilloche variant="rosette" seed={`empty:${kind}`} density={0.8} className="empty-seal-art" />}
      <span className="empty-seal-disc" />
      <svg viewBox="30 10 100 100" width="46%" height="46%" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" focusable="false" aria-hidden="true">
        {ART[kind]}
      </svg>
    </span>
  );
}
