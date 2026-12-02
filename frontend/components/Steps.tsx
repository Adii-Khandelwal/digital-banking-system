import { Mark } from "./StatusMark";
import { shortDateTime } from "./TransactionRow";
import type { Shape, Step, StepState } from "@/lib/status";
import s from "./Steps.module.css";

const SHAPE: Record<StepState, Shape> = { done: "done", now: "active", next: "waiting", stopped: "stopped" };
const WORD: Record<StepState, string> = { done: "Done", now: "Now", next: "Next", stopped: "Stopped" };

/**
 * The transfer as a vertical ledger: a time column, a rail with one marker per step, and a plain line for each step.
 * A tick when done, a ringed dot now (breathing while the page is still checking), a dashed ring next, a square when stopped.
 * The last line is ruled twice, like the foot of a column of figures.
 */
export default function Steps({ steps, live = false }: { steps: Step[]; live?: boolean }) {
  return (
    <ol className={`${s.steps}${steps.some((x) => x.at) ? "" : " " + s.untimed}`}>
      {steps.map((step) => (
        <li key={step.title} className={`${s.step} ${s[step.state]}`} aria-current={step.state === "now" ? "step" : undefined}>
          <span className={s.time}>{step.at ? shortDateTime(step.at) : ""}</span>
          <span className={`${s.dot}${live && step.state === "now" ? " " + s.live : ""}`}>
            <Mark shape={SHAPE[step.state]} />
          </span>
          <span className={s.body}>
            <span className={s.title}>
              {step.title}
              <span className={s.state}>{WORD[step.state]}</span>
            </span>
            <span className={s.detail}>{step.detail}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
