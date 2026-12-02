import { ImageResponse } from "next/og";
import { engrave } from "./guilloche";

/** The share image and the app icon: deep teal, the seeded engraving in brass, a brass frame. Same material as the start page cover. */
const TEAL = "#002c35";
const BRASS = "#bb9951";
const CREAM = "#f0e8ce";

export function shareImage(width: number, height: number) {
  const rosette = engrave("rosette", "passbook-cover", 1.2);
  const band = engrave("band", "passbook-cover", 1);
  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", position: "relative", background: TEAL, color: CREAM }}>
        <svg width={width} height={height} viewBox="0 0 480 160" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0 }}>
          {band.paths.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={CREAM} strokeWidth={0.4} strokeOpacity={0.12} />
          ))}
        </svg>
        <svg width={760} height={760} viewBox="-120 -120 240 240" style={{ position: "absolute", right: -190, top: -190 }}>
          {rosette.paths.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={BRASS} strokeWidth={0.45} strokeOpacity={0.75} />
          ))}
        </svg>
        <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
          <rect x={24} y={24} width={width - 48} height={height - 48} rx={8} fill="none" stroke={BRASS} strokeWidth={2} strokeOpacity={0.6} />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: "0 80px 84px", width: "100%" }}>
          <div style={{ fontSize: 34, letterSpacing: 6, color: BRASS, marginBottom: 20, display: "flex" }}>PASSBOOK</div>
          <div style={{ fontSize: 112, lineHeight: 1.02, letterSpacing: -3, maxWidth: 820, display: "flex" }}>The bank you can read.</div>
        </div>
      </div>
    ),
    { width, height },
  );
}
