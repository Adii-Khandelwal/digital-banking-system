"use client";

import { useEffect, useRef } from "react";
import { DUR, EASE } from "@/lib/motion";
import { splitMoney } from "@/lib/money";
import { moneyWords } from "@/lib/words";

/**
 * An amount set like a printed figure: a small raised rupee sign, the rupees, then the paise lighter and smaller.
 * Screen readers get the amount in words; the typeset parts are hidden from them.
 */
export function Money({ value, sign, className }: { value: number; sign?: "+" | "-" | "none"; className?: string }) {
  const { symbol, whole, paise } = splitMoney(Math.abs(value));
  const mark = sign === "+" ? "+" : sign === "-" ? "−" : "";
  return (
    <span className={`money${className ? " " + className : ""}`}>
      <span className="sr-only">{(sign === "-" ? "minus " : "") + moneyWords(Math.abs(value))}</span>
      <span aria-hidden="true" className="money-fig">
        {mark && <span className="money-sign">{mark}</span>}
        <span className="money-sym">{symbol}</span>
        <span className="money-whole">{whole}</span>
        <span className="money-paise">{paise}</span>
      </span>
    </span>
  );
}

/** The big balance. When the value changes (a transfer settles, money is added) the figures rise into place, once; under reduced motion they just change. */
export function Balance({ value }: { value: number }) {
  const long = splitMoney(value).whole.length > 9;
  const el = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.current?.animate({ transform: ["translateY(0.28em)", "translateY(0)"], opacity: [0, 1] }, { duration: DUR.reveal, easing: EASE.out });
  }, [value]);
  return (
    <p className={`balance${long ? " long" : ""}`}>
      <span ref={el} style={{ display: "inline-block" }}>
        <Money value={value} />
      </span>
    </p>
  );
}
