/*
 * Engraved line-work, generated from a seed. Pure geometry: the same seed always draws the same engraving,
 * so an account number can print its own pattern on its passbook. No random calls, no clock.
 */

export type GuillocheVariant = "band" | "rosette" | "waves" | "moire";
export interface Engraving {
  box: string;
  paths: string[];
}

const TAU = Math.PI * 2;
const f = (n: number) => n.toFixed(1);

/** FNV-1a: a string to a 32-bit number. */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded generator returning numbers in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const line = (pts: [number, number][]) => "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L");
const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)];
const between = (r: () => number, lo: number, hi: number) => lo + r() * (hi - lo);

/** A rope of waves under a slow envelope, a second family crossing it, and scalloped borders. */
function band(r: () => number, density: number): Engraving {
  const W = 480;
  const H = 160;
  const N = Math.max(4, Math.round(12 * density));
  const p1 = between(r, 44, 84);
  const p2 = between(r, 28, 52);
  const a1 = between(r, 40, 52);
  const a2 = between(r, 24, 34);
  const cycles = pick(r, [2, 3]);
  const phase = r() * TAU;
  const paths: string[] = [];
  for (let i = 0; i < N; i++) {
    const p = (i / N) * TAU;
    const a: [number, number][] = [];
    const b: [number, number][] = [];
    for (let x = 0; x <= W; x += 3) {
      const env = 0.6 + 0.4 * Math.cos((x / W) * TAU * cycles + phase);
      a.push([x, H / 2 + a1 * env * Math.sin((x / p1) * Math.PI + p)]);
      b.push([x, H / 2 + a2 * (1.4 - env) * Math.sin((x / p2) * Math.PI - p)]);
    }
    paths.push(line(a), line(b));
  }
  const scallop = between(r, 12, 20);
  for (let i = 0; i < 4; i++) {
    const p = (i / 4) * TAU;
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let x = 0; x <= W; x += 2) {
      top.push([x, 10 + 5 * Math.sin((x / scallop) * Math.PI + p)]);
      bot.push([x, H - 10 + 5 * Math.sin((x / scallop) * Math.PI + p)]);
    }
    paths.push(line(top), line(bot));
  }
  return { box: "0 0 480 160", paths };
}

/** Layered epitrochoids: a seal of looped petals. R/r is a whole number, so every curve closes after one turn. */
function rosette(r: () => number, density: number): Engraving {
  const R = 72;
  const rr = pick(r, [2, 3, 4, 6, 8, 9, 12] as const);
  const k = (R + rr) / rr;
  const layers = Math.max(3, Math.round(pick(r, [4, 5, 6] as const) * density));
  const petals = R / rr + 1;
  const paths: string[] = [];
  const d0 = between(r, 0.3, 0.55) * R;
  for (let i = 0; i < layers; i++) {
    const d = d0 * (1 - (i % 3) * 0.28);
    const rot = (TAU / (petals * 2)) * (i % 2) + (i >> 1) * (TAU / (petals * 4));
    const pts: [number, number][] = [];
    const steps = 1520;
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * TAU;
      const x = (R + rr) * Math.cos(t) - d * Math.cos(k * t);
      const y = (R + rr) * Math.sin(t) - d * Math.sin(k * t);
      pts.push([x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    paths.push(line(pts) + "Z");
  }
  return { box: "-120 -120 240 240", paths };
}

/** Concentric wave bands: rings whose radius breathes with a whole number of lobes. */
function waves(r: () => number, density: number): Engraving {
  const rings = Math.max(8, Math.round(26 * density));
  const lobes = pick(r, [6, 8, 10, 12, 14] as const);
  const lobes2 = lobes + pick(r, [-2, 2, 4] as const);
  const amp = between(r, 2.5, 5);
  const phase = r() * TAU;
  const paths: string[] = [];
  for (let i = 0; i < rings; i++) {
    const base = 8 + (i / rings) * 104;
    const pts: [number, number][] = [];
    for (let s = 0; s <= 360; s++) {
      const t = (s / 360) * TAU;
      const rad = base + amp * Math.sin(lobes * t + phase + i * 0.18) + amp * 0.6 * Math.sin(lobes2 * t - i * 0.12);
      pts.push([rad * Math.cos(t), rad * Math.sin(t)]);
    }
    paths.push(line(pts) + "Z");
  }
  return { box: "-120 -120 240 240", paths };
}

/** Two line fields with slightly different spacing: where they cross, a moire shimmer appears. */
function moire(r: () => number, density: number): Engraving {
  const W = 480;
  const H = 160;
  const gap = 5 / density;
  const ratio = between(r, 1.05, 1.1);
  const amp = between(r, 6, 14);
  const per = between(r, 90, 170);
  const phase = r() * TAU;
  const paths: string[] = [];
  for (const [g, sign] of [[gap, 1], [gap * ratio, -1]] as const) {
    for (let y = -20; y <= H + 20; y += g) {
      const pts: [number, number][] = [];
      for (let x = 0; x <= W; x += 4) pts.push([x, y + sign * amp * Math.sin((x / per) * TAU + phase + y * 0.02)]);
      paths.push(line(pts));
    }
  }
  return { box: "0 0 480 160", paths };
}

const BUILD = { band, rosette, waves, moire } as const;

/** The engraving for a seed. `density` scales the number of lines (1 is the house weight). */
export function engrave(variant: GuillocheVariant, seed: string, density = 1): Engraving {
  return BUILD[variant](rng(hashSeed(`${variant}:${seed}`)), Math.min(2, Math.max(0.4, density)));
}

/** The text of the microprint ribbon. */
export const MICROPRINT = "PASSBOOK · PRACTICE BANK · NO REAL MONEY · ";

/** An engraving as a CSS `url(...)` image (black hairlines), for use as a mask. */
export function engravingUrl(variant: GuillocheVariant, seed: string, density = 1, stroke = 1): string {
  const e = engrave(variant, seed, density);
  const body = e.paths.map((d) => `<path d="${d}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${e.box}" fill="none" stroke="#000" stroke-width="${stroke}"><g vector-effect="non-scaling-stroke">${body}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27").replace(/"/g, "%22")}")`;
}
