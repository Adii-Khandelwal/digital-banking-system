import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DUR, EASE } from "./motion";

const root = join(__dirname, "..");
const cssFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    if (f === "node_modules" || f.startsWith(".")) return [];
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return cssFiles(p);
    return p.endsWith(".css") ? [p] : [];
  });
const files = [...cssFiles(join(root, "app")), ...cssFiles(join(root, "components"))].map((path) => ({
  name: path.slice(root.length + 1),
  css: readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
}));
const globals = files.find((f) => f.name === "app/globals.css")!.css;

type Decl = { file: string; context: string[]; selector: string; prop: string; value: string };
/** Walk the CSS once: every declaration with its selector and the at-rules around it. */
function declarations(css: string, file: string): Decl[] {
  const out: Decl[] = [];
  const stack: string[] = [];
  let buf = "";
  for (const ch of css) {
    if (ch === "{") {
      stack.push(buf.trim().replace(/\s+/g, " "));
      buf = "";
    } else if (ch === "}") {
      pushDecl(buf);
      stack.pop();
      buf = "";
    } else if (ch === ";") {
      pushDecl(buf);
      buf = "";
    } else buf += ch;
  }
  function pushDecl(text: string) {
    const m = text.trim().match(/^([\w-]+)\s*:\s*([\s\S]+)$/);
    if (!m || !stack.length) return;
    const selector = stack[stack.length - 1];
    if (selector.startsWith("@media") || selector.startsWith("@keyframes")) return;
    out.push({ file, context: stack.slice(0, -1), selector, prop: m[1], value: m[2].trim().replace(/\s+/g, " ") });
  }
  return out;
}
const decls = files.flatMap((f) => declarations(f.css, f.name));
const inReduced = (d: Decl) => d.context.some((c) => c.includes("prefers-reduced-motion"));
const where = (d: Decl) => `${d.file} ${d.selector} { ${d.prop}: ${d.value} }`;

describe("motion tokens", () => {
  const rootBlock = globals.match(/:root\s*\{([\s\S]*?)\n\}/)![1];
  const token = (name: string) => rootBlock.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();

  it("CSS custom properties match lib/motion.ts", () => {
    for (const [k, v] of Object.entries(DUR)) expect(token(`dur-${k}`), `--dur-${k}`).toBe(`${v}ms`);
    expect(token("ease-out")).toBe(EASE.out);
    expect(token("ease-in-out")).toBe(EASE.inOut);
  });
});

describe("motion rules in CSS", () => {
  it("never transitions all", () => {
    const bad = decls.filter((d) => /^transition(-property)?$/.test(d.prop) && /(^|[\s,])all\b/.test(d.value));
    expect(bad.map(where)).toEqual([]);
  });

  it("uses no easing keyword, only the tokens (so no ease-in)", () => {
    const bad = decls.filter((d) => /transition|animation/.test(d.prop) && /(?<![-\w])ease(-in|-out|-in-out)?(?![-\w])/.test(d.value));
    expect(bad.map(where)).toEqual([]);
  });

  it("uses no duration literal in transition or animation (the success mark's draw delays are the exception)", () => {
    const bad = decls.filter((d) => /^(transition|animation)(-duration)?$/.test(d.prop) && /\b\d*\.?\d+m?s\b/.test(d.value) && !/^draw /.test(d.value) && !inReduced(d));
    expect(bad.map(where)).toEqual([]);
  });

  it("has no animation-delay outside the reduced-motion block", () => {
    expect(decls.filter((d) => d.prop === "animation-delay" && !inReduced(d)).map(where)).toEqual([]);
  });

  it("puts every :hover inside a hover media query", () => {
    const bad = decls.filter((d) => d.selector.includes(":hover") && !d.context.some((c) => /\(hover: hover\)/.test(c) && /\(pointer: fine\)/.test(c)));
    expect(bad.map(where)).toEqual([]);
  });

  it("redefines the duration tokens under prefers-reduced-motion", () => {
    const want = { "--dur-fast": "var(--dur-reduced)", "--dur-base": "0ms", "--dur-slow": "0ms", "--dur-page": "0ms" };
    const got = Object.fromEntries(decls.filter((d) => d.file === "app/globals.css" && d.selector === ":root" && inReduced(d)).map((d) => [d.prop, d.value]));
    expect(got).toMatchObject(want);
  });

  it("has no scale(0)", () => {
    expect(files.filter((f) => /scale\(\s*0\s*[,)]/.test(f.css)).map((f) => f.name)).toEqual([]);
  });

  it("presses with scale(0.97) only", () => {
    const scales = decls.filter((d) => d.prop === "transform" && d.selector.includes(":active")).map((d) => d.value);
    expect(scales.length).toBeGreaterThan(5);
    for (const v of scales) expect(v).toMatch(/^(scale\(0\.97\)|none)$/);
  });

  it("keyframes animate only transform, opacity and color", () => {
    const bad: string[] = [];
    for (const f of files) {
      for (const m of f.css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
        for (const p of m[2].matchAll(/([\w-]+)\s*:/g)) {
          const prop = p[1];
          const ok = ["transform", "opacity", "color"].includes(prop) || (prop === "stroke-dashoffset" && m[1] === "draw");
          if (!ok) bad.push(`${f.name} ${m[1]}: ${prop}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("transitions only named properties; grid-template-rows only on .reveal", () => {
    const ok = /^(opacity|transform|color|background-color|border-color|text-decoration-color|grid-template-rows|none)$/;
    const bad: string[] = [];
    for (const d of decls.filter((d) => d.prop === "transition")) {
      for (const part of d.value.split(/,(?![^(]*\))/)) {
        const prop = part.trim().split(" ")[0];
        if (!ok.test(prop) || (prop === "grid-template-rows" && d.selector !== ".reveal")) bad.push(where(d));
      }
    }
    expect(bad).toEqual([]);
    // clip-path may be static (screen-reader text, torn edge) but never animated in CSS: the theme reveal is in ThemeToggle.tsx
    expect(files.filter((f) => /clip-path[^;]*;[^}]*transition|transition[^;]*clip-path|@keyframes[^{]+\{[^@]*clip-path/.test(f.css)).map((f) => f.name)).toEqual([]);
  });
});
