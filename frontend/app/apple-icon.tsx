import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The monogram on the cover colour: a spine, two cream rules and a brass one. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: 180, height: 180, display: "flex", background: "#f6f3eb" }}>
        <div style={{ position: "absolute", left: 18, top: 18, width: 144, height: 144, background: "#002c35", borderRadius: 24, display: "flex" }} />
        <div style={{ position: "absolute", left: 52, top: 18, width: 3, height: 144, background: "#bb9951", display: "flex" }} />
        <div style={{ position: "absolute", left: 76, top: 58, width: 66, height: 10, background: "#f0e8ce", display: "flex" }} />
        <div style={{ position: "absolute", left: 76, top: 86, width: 66, height: 10, background: "#f0e8ce", display: "flex" }} />
        <div style={{ position: "absolute", left: 76, top: 114, width: 40, height: 10, background: "#bb9951", display: "flex" }} />
      </div>
    ),
    size,
  );
}
