"use client";

import { useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import Steps from "@/components/Steps";
import SuccessMark from "@/components/SuccessMark";
import { formatMoney, splitMoney } from "@/lib/money";
import { DEMO_AMOUNT, DEMO_START_BALANCE, demoFrames, type DemoRun } from "./demoFrames";
import s from "./TransferDemo.module.css";

const LAST = 2;
const rupees = (n: number) => formatMoney(n).replace(/\.00$/, "");
const AT = [0, 1100, 2400]; // ms after the press that each frame shows; slow enough to read each step

function announce(run: DemoRun, frame: number): string {
  const money = rupees(DEMO_AMOUNT[run]);
  if (frame === 0) return `Setting ${money} aside.`;
  if (frame === 1) return "Checking the transfer.";
  return run === "small" ? `${money} reached account ending 5566.` : "This transfer looked unusual and needs a code.";
}

/**
 * "See it work": a sample transfer steps through the real Steps list when the visitor presses a button.
 * It starts on the finished large example, so it reads fully without any motion; under reduced motion a press jumps to the end.
 */
export default function TransferDemo() {
  const [run, setRun] = useState<DemoRun>("large");
  const [frame, setFrame] = useState(LAST);
  const [pressed, setPressed] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const play = (next: DemoRun) => {
    timers.current.forEach(clearTimeout);
    setRun(next);
    setPressed(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setFrame(LAST);
    setFrame(0);
    timers.current = AT.slice(1).map((ms, i) => window.setTimeout(() => setFrame(i + 1), ms));
  };

  const f = demoFrames(run)[frame];
  const amount = DEMO_AMOUNT[run];
  const balance = splitMoney(f.held ? DEMO_START_BALANCE - amount : DEMO_START_BALANCE);
  const done = frame === LAST;

  return (
    <section className={s.demo} id="see-it-work" aria-labelledby="demo-h">
      <div className={s.words}>
        <h2 id="demo-h" className={s.title}>
          Watch a transfer go through
        </h2>
        <p className={s.lead}>Pick an amount. A small one goes straight through. A large one stops and asks for a code before any money reaches the other person.</p>
        <div className={s.choices} role="group" aria-label="Try a sample transfer">
          {(["small", "large"] as const).map((r) => (
            <button key={r} type="button" className={`cta ${run === r && pressed ? "" : "cta-quiet"} ${s.choice}`} aria-pressed={pressed && run === r} onClick={() => play(r)}>
              Send {rupees(DEMO_AMOUNT[r])}
            </button>
          ))}
        </div>
        <p className={s.note}>A pretend account. Nothing is sent and nothing is saved.</p>
        <p className="sr-only" role="status">
          {pressed ? announce(run, frame) : ""}
        </p>
      </div>

      <figure className={`${s.sheet}${pressed ? " " + s.played : ""}`} aria-label="Example account and transfer, not real">
        <figcaption className={s.head}>
          <span className={s.who}>
            <Avatar name="Asha Rao" size={40} />
            <span>
              <strong>Asha Rao</strong>
              <span className={s.tag}>Example account</span>
            </span>
          </span>
          <span className={s.balanceBox}>
            <span className={s.balanceLabel}>Balance</span>
            <span className={s.balance}>
              {balance.symbol}
              {balance.whole}
              <span className={s.paise}>.{balance.paise}</span>
            </span>
          </span>
        </figcaption>

        <p className={s.to}>
          <Avatar digits="5566" size={32} />
          <span>
            Sending <strong className="num">{rupees(amount)}</strong> to account ending <span className="mono">5566</span>
          </span>
        </p>

        <Steps steps={f.steps} live={!done} />

        {done && run === "small" && (
          <div className={`notice good ${s.outcome} ${s.sent}`}>
            <SuccessMark size={28} label="Sent" />
            <div>
              <p className="notice-label">Sent</p>
              <p>{rupees(DEMO_AMOUNT.small)} reached account ending 5566.</p>
            </div>
          </div>
        )}
        {done && run === "large" && (
          <div className={`${s.outcome} ${s.code}`}>
            <span className={s.boxes} aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} className={s.box} />
              ))}
            </span>
            <div className="notice alert">
              <p className="notice-label">You get one try</p>
              <p>A wrong code cancels this transfer, refunds {rupees(DEMO_AMOUNT.large)} to your account and blocks it until you contact the bank. Compare the digits with the message before you confirm.</p>
            </div>
          </div>
        )}
      </figure>
    </section>
  );
}
