"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import Icon from "./Icon";
import { DUR, EASE } from "@/lib/motion";

type Theme = "light" | "dark";
const KEY = "passbook:theme";

function resolve(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Light and dark from the same tokens. A pointer click reveals the new theme as a circle growing from the click; a key press swaps at once. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null); // null until mounted, so server and first client render match

  useEffect(() => {
    setTheme(resolve());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      try {
        if (!localStorage.getItem(KEY)) setTheme(mq.matches ? "dark" : "light");
      } catch {}
    };
    mq.addEventListener("change", follow);
    return () => mq.removeEventListener("change", follow);
  }, []);

  useEffect(() => {
    if (!theme) return;
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.removeAttribute("media");
      m.setAttribute("content", bg);
    });
  }, [theme]);

  const choose = (next: Theme, e: React.MouseEvent) => {
    const apply = () => {
      flushSync(() => setTheme(next));
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem(KEY, next);
      } catch {}
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (e.detail === 0 || reduce || !document.startViewTransition) return apply();

    const x = e.clientX;
    const y = e.clientY;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(apply);
    t.ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: DUR.reveal, easing: EASE.out, pseudoElement: "::view-transition-new(root)" },
      ),
    );
  };

  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className="icon-button" aria-label={theme ? `Switch to ${next} theme` : "Switch theme"} onClick={(e) => choose(next, e)}>
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
  );
}
