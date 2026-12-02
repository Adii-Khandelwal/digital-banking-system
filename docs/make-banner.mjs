// Draws docs/assets/banner.svg: the engraved passbook cover from the app (guilloche line-work from formulas), with the project name.
// Run: node docs/make-banner.mjs   (no dependencies)
import { writeFileSync } from "node:fs";

const TAU = Math.PI * 2;
const f = (n) => n.toFixed(1);
const line = (pts) => "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L");

// A rope of crossing waves across the full width.
function band(W, H, y0) {
  const out = [];
  const N = 14;
  for (let i = 0; i < N; i++) {
    const p = (i / N) * TAU;
    const a = [], b = [];
    for (let x = 0; x <= W; x += 7) {
      const env = 0.6 + 0.4 * Math.cos((x / W) * TAU * 2.5);
      a.push([x, y0 + H / 2 + (H * 0.30) * env * Math.sin((x / 90) * TAU * 0.5 + p)]);
      b.push([x, y0 + H / 2 + (H * 0.20) * (1.4 - env) * Math.sin((x / 60) * TAU * 0.5 - p)]);
    }
    out.push(line(a), line(b));
  }
  return out;
}

// Layered epitrochoids: a seal of looped petals.
function rosette(R, r) {
  const k = (R + r) / r;
  const out = [];
  for (const [d, rot] of [[R * 0.5, 0], [R * 0.5, TAU / 38], [R * 0.36, 0], [R * 0.36, TAU / 38], [R * 0.22, TAU / 76]]) {
    const pts = [];
    for (let s = 0; s <= 760; s++) {
      const t = (s / 760) * TAU;
      const x = (R + r) * Math.cos(t) - d * Math.cos(k * t);
      const y = (R + r) * Math.sin(t) - d * Math.sin(k * t);
      pts.push([x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    out.push(line(pts) + "Z");
  }
  return out;
}

const W = 1280, H = 400;
const bandPaths = band(W, H, 0).map((d) => `<path d="${d}"/>`).join("");
const seal = rosette(150, 6).map((d) => `<path d="${d}"/>`).join("");
const sealSmall = rosette(90, 4).map((d) => `<path d="${d}"/>`).join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
  <title id="t">Passbook</title>
  <desc id="d">An engraved passbook cover in deep teal with brass line-work, and the words Passbook: a bank you can read.</desc>
  <style>
    .seal { transform-origin: 0 0; animation: turn 180s linear infinite; }
    .seal2 { transform-origin: 0 0; animation: turn 120s linear infinite reverse; }
    .rule { stroke-dasharray: 640; stroke-dashoffset: 640; animation: draw 2.2s 0.3s ease-out forwards; }
    .rise { opacity: 0; animation: rise 0.9s ease-out forwards; }
    .r1 { animation-delay: 0.2s } .r2 { animation-delay: 0.45s } .r3 { animation-delay: 0.7s }
    @keyframes turn { to { transform: rotate(360deg); } }
    @keyframes draw { to { stroke-dashoffset: 0; } }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .seal, .seal2, .rule, .rise { animation: none; stroke-dashoffset: 0; opacity: 1; } }
  </style>
  <rect width="${W}" height="${H}" fill="#0c3640"/>
  <g fill="none" stroke="#c49a45" stroke-width="0.6" opacity="0.30">${bandPaths}</g>
  <g fill="none" stroke="#f2ead6" stroke-width="0.5" opacity="0.07">${band(W, H, 0).slice(0, 14).map((d) => `<path d="${d}" transform="translate(0 6)"/>`).join("")}</g>
  <g transform="translate(1040 200)"><g class="seal" fill="none" stroke="#c49a45" stroke-width="0.7" opacity="0.85">${seal}</g></g>
  <g transform="translate(1040 200)"><g class="seal2" fill="none" stroke="#f2ead6" stroke-width="0.6" opacity="0.5">${sealSmall}</g></g>
  <circle cx="1040" cy="200" r="38" fill="#0c3640" stroke="#c49a45" stroke-width="1"/>
  <rect x="1022" y="186" width="36" height="5" rx="2" fill="#f2ead6"/><rect x="1022" y="197" width="36" height="5" rx="2" fill="#f2ead6"/><rect x="1022" y="208" width="22" height="5" rx="2" fill="#f2ead6"/>
  <rect x="26" y="26" width="${W - 52}" height="${H - 52}" rx="14" fill="none" stroke="#c49a45" stroke-width="1" opacity="0.55"/>
  <g font-family="Georgia, 'Times New Roman', serif" fill="#f2ead6">
    <text class="rise r1" x="84" y="150" font-size="22" fill="#c49a45" letter-spacing="3" font-family="Helvetica, Arial, sans-serif">THE BANK YOU CAN READ</text>
    <text class="rise r2" x="80" y="250" font-size="120" letter-spacing="-3">Passbook</text>
    <path class="rule" d="M84 282 H724" stroke="#c49a45" stroke-width="1.5" fill="none"/>
    <text class="rise r3" x="84" y="326" font-size="26" fill="#b4c8ca" font-family="Helvetica, Arial, sans-serif">Every transfer is held, checked, and explained, step by step.</text>
  </g>
</svg>
`;
writeFileSync(new URL("./assets/banner.svg", import.meta.url), svg);
console.log("banner.svg", Math.round(svg.length / 1024) + " KB");
