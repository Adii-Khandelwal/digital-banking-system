import { DUR } from "./motion";

const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scroll the window to a y position, eased (320ms up to 700ms by distance). Touch, wheel or a key stops it. Jumps under reduced motion. */
export function glideTo(top: number) {
  const from = scrollY;
  const dist = top - from;
  if (reduced() || Math.abs(dist) < 2) return scrollTo({ top, behavior: "instant" });
  const dur = Math.min(700, Math.max(DUR.slow, Math.abs(dist) * 0.5));
  const t0 = performance.now();
  let raf = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    for (const e of ["wheel", "touchstart", "keydown"]) removeEventListener(e, stop);
  };
  for (const e of ["wheel", "touchstart", "keydown"]) addEventListener(e, stop, { passive: true });
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / dur);
    scrollTo({ top: from + dist * easeOut(t), behavior: "instant" });
    if (t < 1) raf = requestAnimationFrame(step);
    else stop();
  };
  raf = requestAnimationFrame(step);
}

/** Glide so that `el` sits `block` (start or centre) in view. */
export function glideToElement(el: Element, block: "start" | "center" = "start") {
  const r = el.getBoundingClientRect();
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const top = block === "center" ? r.top + scrollY - (innerHeight - r.height) / 2 : r.top + scrollY - margin;
  glideTo(Math.max(0, top));
}
