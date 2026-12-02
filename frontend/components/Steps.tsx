import { Mark } from "./StatusMark";
import type { Shape, Step, StepState } from "@/lib/status";
import s from "./Steps.module.css";

const SHAPE: Record<StepState, Shape> = { done: "done", now: "active", next: "waiting", stopped: "stopped" };

const WORD: Record<StepState, string> = { done: "Done", now: "Now", next: "Next", stopped: "Stopped" };

/**
 * The saga as a short list with a rail: a filled dot when done, a ringed dot now, a dashed ring next, a cross when stopped.
 * Shape and word, never colour alone. `live` lets the current step breathe while the page is still polling.
 */
export default function Steps({ steps, live = false }: { steps: Step[]; live?: boolean }) {
  return (
    <ol className={s.steps}>
      {steps.map((step) => (
        <li key={step.title} className={`${s.step} ${s[step.state]}`} aria-current={step.state === "now" ? "step" : undefined}>
          <span className={`${s.dot}${live && step.state === "now" ? " " + s.live : ""}`}>
            <Mark shape={SHAPE[step.state]} />
          </span>
          <span className={s.title}>{step.title}</span>
          <span className={s.state}>{WORD[step.state]}</span>
          <span className={s.detail}>{step.detail}</span>
        </li>
      ))}
    </ol>
  );
}
