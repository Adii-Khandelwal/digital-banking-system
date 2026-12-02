import type { TransactionStatus } from "./types";

/** The page headline: what is happening to the money, in a short sentence, from the reader's side. */
export function headline(status: TransactionStatus, mine: boolean): string {
  switch (status) {
    case "PENDING":
    case "PROCESSING":
      return mine ? "Your money is being checked." : "Money is on its way to you.";
    case "PENDING_VERIFICATION":
      return mine ? "We need a code from you." : "Waiting for the sender to confirm.";
    case "COMPLETED":
      return mine ? "Your money has arrived." : "You have received money.";
    case "FLAGGED":
      return mine ? "Cancelled. Your money is back." : "Cancelled. Nothing was added to your balance.";
    case "FAILED":
      return "This transfer did not go through.";
    default:
      return "Transfer";
  }
}

/** One line on what happens next. */
export function nextLine(status: TransactionStatus, mine: boolean): string {
  switch (status) {
    case "PENDING":
    case "PROCESSING":
      return mine ? "In a few seconds it either arrives or we ask you for a code. If nothing happens within about 90 seconds, we cancel it and your money comes back." : "Once the check passes, the money is added to your balance.";
    case "PENDING_VERIFICATION":
      return mine ? "Enter the code. If it is right, the money goes on its way. If you do nothing, the transfer is cancelled after a few minutes and your money comes back." : "If the sender confirms, the money is added to your balance. If they do not, the transfer is cancelled.";
    case "COMPLETED":
      return mine ? "Nothing more to do. The money is with the receiver." : "Nothing more to do. The money is in your balance.";
    case "FLAGGED":
      return mine ? "Your balance has been restored. The account stays blocked until you contact the bank, and then you can send again." : "Nothing more to do.";
    case "FAILED":
      return mine ? "Check your balance, then try again." : "Nothing more to do.";
    default:
      return "";
  }
}

/** Why we sometimes ask for a code: the kinds of transfer that get a second look. We do not say which one applied. */
export const CHECK_REASONS = ["Many transfers in a short time", "An amount far above what you usually send", "A transfer of nearly all of your balance"] as const;

/** Seconds a held transfer may take before it is cancelled and refunded, and how long a code works. Both are server rules. */
export const HOLD_SECONDS = 90;
export const CODE_SECONDS = 5 * 60;

/** m:ss for a countdown; never negative. */
export function clock(totalSeconds: number): string {
  const t = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
