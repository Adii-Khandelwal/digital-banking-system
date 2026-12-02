"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import LogoMark from "./LogoMark";

/** A click on a link to another page that has not arrived after 400ms shows the mark, breathing, until the new path arrives (10s limit). A keyboard-started click never shows it. */
export default function NavPending() {
  const path = usePathname();
  const [from, setFrom] = useState<string | null>(null); // the path we were on when the mark came up
  const here = useRef(path);
  useEffect(() => {
    here.current = path;
  }, [path]);

  useEffect(() => {
    let show = 0;
    let give = 0;
    const clear = () => {
      clearTimeout(show);
      clearTimeout(give);
    };
    const onClick = (e: MouseEvent) => {
      clear();
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || e.defaultPrevented || e.detail === 0 || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== "_self") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === here.current) return;
      const start = here.current;
      show = window.setTimeout(() => {
        if (here.current !== start) return;
        setFrom(start);
        give = window.setTimeout(() => setFrom(null), 10_000);
      }, 400);
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      clear();
    };
  }, []);

  if (from === null || from !== path) return null;
  return (
    <div className="nav-pending" aria-hidden="true">
      <LogoMark size={56} />
    </div>
  );
}
