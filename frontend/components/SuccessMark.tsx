/** A ring and a tick that draw themselves once (static under reduced motion). Pair it with a heading that says what finished. */
export default function SuccessMark({ size = 56, label = "Done", tone = "positive" }: { size?: number; label?: string; tone?: "positive" | "brand" }) {
  return (
    <svg className={`success-mark success-${tone}`} viewBox="0 0 56 56" width={size} height={size} role="img" aria-label={label}>
      <circle className="success-disc" cx="28" cy="28" r="27" />
      <circle className="success-ring" cx="28" cy="28" r="22" pathLength={1} />
      <path className="success-tick" d="M18.5 28.5l6.5 6.5 12.5-13" pathLength={1} />
    </svg>
  );
}
