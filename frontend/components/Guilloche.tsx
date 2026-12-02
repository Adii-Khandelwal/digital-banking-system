import { engrave, MICROPRINT, type GuillocheVariant } from "@/lib/guilloche";

/**
 * Engraved guilloche, the fine interlaced line-work printed on banknotes and passbook covers.
 * Every path comes from `seed`, so an account number always prints the same engraving.
 * Decorative only (aria-hidden). Colour is `colour` or the surrounding `currentColor`; strokes stay hairline at any size.
 */
export default function Guilloche({
  seed = "passbook",
  colour,
  density = 1,
  variant = "band",
  className,
}: {
  seed?: string;
  colour?: string;
  density?: number;
  variant?: GuillocheVariant;
  className?: string;
}) {
  const s = engrave(variant, seed, density);
  const wide = variant === "band" || variant === "moire";
  return (
    <svg
      className={`guilloche guilloche-${variant}${className ? " " + className : ""}`}
      viewBox={s.box}
      preserveAspectRatio={wide ? "xMidYMid slice" : "xMidYMid meet"}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      style={colour ? { color: colour } : undefined}
    >
      {s.paths.map((d, i) => (
        <path key={i} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** A ribbon of tiny repeating text, the kind printed along a banknote's edge. Needs a unique `id` per page. */
export function Microprint({ id, className }: { id: string; className?: string }) {
  const text = MICROPRINT.repeat(8);
  return (
    <svg className={`microprint${className ? " " + className : ""}`} viewBox="0 0 600 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <path id={id} d="M0 6.5H600" />
      </defs>
      <text fill="currentColor" fontSize="5" letterSpacing="0.6" textLength="600" lengthAdjust="spacing">
        <textPath href={`#${id}`}>{text}</textPath>
      </text>
    </svg>
  );
}
