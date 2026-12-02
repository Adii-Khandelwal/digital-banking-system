import type { PaymentStatus, TransactionStatus } from "./types";

/** `shape` is what the reader sees besides the word: state is never shown by colour alone. */
export type Shape = "done" | "active" | "waiting" | "stopped" | "held" | "code" | "refunded";
export type Tone = "teal" | "positive" | "brass" | "muted" | "alert";

export interface StatusInfo {
  label: string;
  shape: Shape;
  /** Hue; a shape and a word always go with it. */
  tone: Tone;
  /** Needs the reader to do something or know something. */
  attention: boolean;
  /** Still moving: keep polling. */
  live: boolean;
  explain: string;
}

export const TRANSACTION_STATUS: Record<TransactionStatus, StatusInfo> = {
  PENDING: { label: "Held", shape: "held", tone: "teal", attention: false, live: true, explain: "The transfer is waiting to start." },
  PROCESSING: { label: "Held", shape: "held", tone: "teal", attention: false, live: true, explain: "The money has left your balance and we are checking the transfer. This takes a few seconds." },
  PENDING_VERIFICATION: {
    label: "Needs code",
    shape: "code",
    tone: "brass",
    attention: true,
    live: false,
    explain: "This transfer looked unusual. Enter the 6-digit code we sent to confirm it is you.",
  },
  COMPLETED: { label: "Completed", shape: "done", tone: "positive", attention: false, live: false, explain: "The money has reached the receiver." },
  FAILED: { label: "Failed", shape: "stopped", tone: "alert", attention: true, live: false, explain: "The transfer did not go through." },
  FLAGGED: { label: "Refunded", shape: "refunded", tone: "muted", attention: true, live: false, explain: "The transfer was cancelled and the money went back to the sender." },
};

export const PAYMENT_STATUS: Record<PaymentStatus, StatusInfo> = {
  CREATED: { label: "Not paid", shape: "waiting", tone: "muted", attention: false, live: false, explain: "You started a payment but it was not completed." },
  PENDING: { label: "Waiting", shape: "waiting", tone: "teal", attention: false, live: true, explain: "We are waiting for the payment to be confirmed." },
  COMPLETED: { label: "Added", shape: "done", tone: "positive", attention: false, live: false, explain: "The money was added to your account." },
  FAILED: { label: "Failed", shape: "stopped", tone: "alert", attention: true, live: false, explain: "The payment did not go through." },
  REFUNDED: { label: "Refunded", shape: "refunded", tone: "muted", attention: false, live: false, explain: "The payment was refunded." },
};

const FALLBACK: StatusInfo = { label: "Unknown", shape: "waiting", tone: "muted", attention: false, live: false, explain: "" };
export const transactionStatus = (s: string): StatusInfo => TRANSACTION_STATUS[s as TransactionStatus] ?? FALLBACK;
export const paymentStatus = (s: string): StatusInfo => PAYMENT_STATUS[s as PaymentStatus] ?? FALLBACK;

export type StepState = "done" | "now" | "next" | "stopped";
export interface Step {
  title: string;
  detail: string;
  state: StepState;
  /** When it happened, when the page knows (the services keep only the start and the end). */
  at?: string | null;
}

/** The saga as the sender sees it, derived from the status alone (the backend keeps no step log). */
export function transactionSteps(status: TransactionStatus, failureReason?: string | null): Step[] {
  const held: Step = { title: "Money taken from your account", detail: "It is set aside so it cannot be spent twice.", state: "done" };
  switch (status) {
    case "PENDING":
    case "PROCESSING":
      return [
        held,
        { title: "Safety check", detail: "We look at how often and how much is being sent.", state: "now" },
        { title: "Sent to the receiver", detail: "Added once the check passes.", state: "next" },
      ];
    case "PENDING_VERIFICATION":
      return [
        held,
        { title: "Safety check", detail: "This transfer looked unusual.", state: "done" },
        { title: "Confirm with a code", detail: "Enter the 6-digit code we sent you.", state: "now" },
        { title: "Sent to the receiver", detail: "Added after the code is confirmed.", state: "next" },
      ];
    case "COMPLETED":
      return [
        held,
        { title: "Safety check", detail: "Passed.", state: "done" },
        { title: "Sent to the receiver", detail: "The money has arrived.", state: "done" },
      ];
    case "FLAGGED":
      return [
        held,
        { title: "Safety check", detail: failureReason || "The transfer was stopped.", state: "stopped" },
        { title: "Refunded", detail: "The money went back to your account.", state: "done" },
      ];
    default:
      return [held, { title: "Transfer", detail: failureReason || "The transfer did not complete.", state: "stopped" }];
  }
}
