"use client";

import { useEffect, useRef } from "react";
import { DUR, EASE } from "@/lib/motion";
import { cleanOtp, OTP_LENGTH, toCells } from "@/lib/otp";
import s from "./OtpInput.module.css";

/**
 * Six boxes for the one-time code, read as 3 + 3.
 * Typing moves on, Backspace removes and moves back, arrows and Home/End move, a paste or an SMS autofill fills all six,
 * and a click past the next empty box lands on the next empty box so the code never has a gap.
 * It never submits by itself: a wrong code cancels the transfer and blocks the account, so the reader presses the button.
 */
export default function OtpInput({ value, onChange, invalid, disabled, describedBy, shake = 0 }: { value: string; onChange: (v: string) => void; invalid?: boolean; disabled?: boolean; describedBy?: string; shake?: number }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const code = cleanOtp(value);
  const cells = toCells(code);
  // The newest code, updated the moment a box changes. Two quick keystrokes (fast typing, SMS autofill) can arrive before
  // React re-renders, so the handlers read this instead of the props from the last render.
  const latest = useRef(code);
  latest.current = code;
  const commit = (next: string) => {
    latest.current = next;
    onChange(next);
  };
  const row = useRef<HTMLDivElement>(null);
  // A wrong or missing code nudges the row sideways once. Under reduced motion the error text and red border carry it alone.
  useEffect(() => {
    if (!shake || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    row.current?.animate({ transform: ["translateX(0)", "translateX(-6px)", "translateX(5px)", "translateX(-3px)", "translateX(0)"] }, { duration: DUR.slow, easing: EASE.out });
  }, [shake]);
  const focus = (i: number) => refs.current[Math.max(0, Math.min(OTP_LENGTH - 1, i))]?.focus();

  /** Replace one box; removing a digit closes the gap, like editing text. */
  const edit = (i: number, digit: string) => {
    const chars = latest.current.split("");
    if (digit) chars[i] = digit;
    else chars.splice(i, 1);
    commit(chars.join("").slice(0, OTP_LENGTH));
  };

  const fill = (raw: string) => {
    const next = cleanOtp(raw);
    commit(next);
    focus(next.length >= OTP_LENGTH ? OTP_LENGTH - 1 : next.length);
  };

  return (
    <div ref={row} className={s.otp} role="group" aria-label="6-digit code" aria-describedby={describedBy}>
      {cells.map((c, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={s.cell}
          value={c}
          data-filled={c ? "" : undefined}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="done"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoCorrect="off"
          spellCheck={false}
          aria-label={`Digit ${i + 1} of ${OTP_LENGTH}`}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          onFocus={(e) => {
            if (i > latest.current.length) return focus(latest.current.length);
            e.currentTarget.select();
          }}
          onChange={(e) => {
            const typed = cleanOtp(e.target.value);
            // Two or more digits at once is a paste or an SMS autofill, not a keystroke.
            if (typed.length > 1 && e.target.value.length > 2) return fill(typed);
            const d = typed.slice(-1);
            if (!d && e.target.value) return; // a letter: ignore
            edit(i, d);
            if (d) focus(i + 1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !latest.current[i]) {
              e.preventDefault();
              if (i > 0) edit(i - 1, "");
              focus(i - 1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              focus(i - 1);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              focus(Math.min(i + 1, latest.current.length));
            } else if (e.key === "Home") {
              e.preventDefault();
              focus(0);
            } else if (e.key === "End") {
              e.preventDefault();
              focus(code.length);
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            fill(e.clipboardData.getData("text"));
          }}
        />
      ))}
    </div>
  );
}
