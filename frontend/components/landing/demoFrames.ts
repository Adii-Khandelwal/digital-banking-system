import { transactionSteps, type Step, type StepState } from "@/lib/status";

export type DemoRun = "small" | "large";

export const DEMO_AMOUNT: Record<DemoRun, number> = { small: 500, large: 11000 };
export const DEMO_START_BALANCE = 12480.5;

export interface DemoFrame {
  steps: Step[];
  /** The money has been set aside, so the shown balance is already lower. */
  held: boolean;
}

const restate = (steps: Step[], states: StepState[]) => steps.map((s, i) => ({ ...s, state: states[i] }));

/** The sample transfer as the sender sees it, one frame per step, built from the real step copy. */
export function demoFrames(run: DemoRun): DemoFrame[] {
  const checking = transactionSteps("PROCESSING");
  return [
    { steps: restate(checking, ["now", "next", "next"]), held: false },
    { steps: checking, held: true },
    { steps: transactionSteps(run === "small" ? "COMPLETED" : "PENDING_VERIFICATION"), held: true },
  ];
}
