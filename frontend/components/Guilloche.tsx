/*
 * Engraved guilloche, the fine interlaced line-work printed on banknotes and passbook covers.
 * Pure geometry: every path comes from a formula, so it is precise and identical on every render.
 * Decorative only (aria-hidden). Colour comes from `currentColor`; strokes stay hairline at any size.
 */

const TAU = Math.PI * 2;
const f = (n: number) => n.toFixed(1);

function line(pts: [number, number][]): string {
  return "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L");
}

/** A rope of waves under a slow envelope, plus a second family that crosses it, plus scalloped borders. */
function band(): string[] {
  const W = 480;
  const H = 160;
  const paths: string[] = [];
  const N = 12;
  for (let i = 0; i < N; i++) {
    const p = (i / N) * TAU;
    const a: [number, number][] = [];
    const b: [number, number][] = [];
    for (let x = 0; x <= W; x += 3) {
      const env = 0.6 + 0.4 * Math.cos((x / W) * TAU * 2);
      a.push([x, H / 2 + 46 * env * Math.sin((x / 60) * TAU * 0.5 + p)]);
      b.push([x, H / 2 + 30 * (1.4 - env) * Math.sin((x / 40) * TAU * 0.5 - p)]);
    }
    paths.push(line(a), line(b));
  }
  for (let i = 0; i < 4; i++) {
    const p = (i / 4) * TAU;
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let x = 0; x <= W; x += 2) {
      top.push([x, 10 + 5 * Math.sin((x / 16) * TAU * 0.5 + p)]);
      bot.push([x, H - 10 + 5 * Math.sin((x / 16) * TAU * 0.5 + p)]);
    }
    paths.push(line(top), line(bot));
  }
  return paths;
}

/** Layered epitrochoids: a seal of looped petals. */
function rosette(): string[] {
  const R = 72;
  const r = 4;
  const k = (R + r) / r;
  const paths: string[] = [];
  for (const [d, rot] of [
    [36, 0],
    [36, TAU / 38],
    [26, 0],
    [26, TAU / 38],
    [16, TAU / 76],
  ] as const) {
    const pts: [number, number][] = [];
    for (let s = 0; s <= 1520; s++) {
      const t = (s / 1520) * TAU;
      const x = (R + r) * Math.cos(t) - d * Math.cos(k * t);
      const y = (R + r) * Math.sin(t) - d * Math.sin(k * t);
      pts.push([x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    paths.push(line(pts) + "Z");
  }
  return paths;
}

const SHAPES = {
  band: { box: "0 0 480 160", paths: band() },
  rosette: { box: "-120 -120 240 240", paths: rosette() },
};

export default function Guilloche({ variant = "band", className }: { variant?: keyof typeof SHAPES; className?: string }) {
  const s = SHAPES[variant];
  return (
    <svg
      className={`guilloche guilloche-${variant}${className ? " " + className : ""}`}
      viewBox={s.box}
      preserveAspectRatio={variant === "band" ? "xMidYMid slice" : "xMidYMid meet"}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
    >
      {s.paths.map((d, i) => (
        <path key={i} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
