import type { Metadata } from "next";
import LegalDoc, { type LegalSection } from "../LegalDoc";

export const metadata: Metadata = { title: "What it can do" };

const SECTIONS: LegalSection[] = [
  {
    id: "use",
    title: "What you can do",
    body: (
      <ul>
        <li>Open an account in under a minute and get a 12-digit account number.</li>
        <li>Add money with Razorpay's test checkout (a test card, no real charge).</li>
        <li>Send money to any other account and watch every step on the transfer's own page.</li>
        <li>See a balance chart, a month-by-month statement, and share or print a transfer receipt.</li>
        <li>Switch between light and dark, and use it on a phone or with only a keyboard.</li>
      </ul>
    ),
  },
  {
    id: "safety",
    title: "How a transfer stays safe",
    body: (
      <>
        <p>The money is set aside first, then a check runs, then it is paid or returned. It never ends half done.</p>
        <ul>
          <li>An unusual transfer (many in a minute, far above your average, or most of your balance) waits for a one-time code.</li>
          <li>A wrong code cancels the transfer, returns the money and blocks the account.</li>
          <li>A transfer that never finishes is refunded by a rescue job. Retries can never pay twice.</li>
        </ul>
      </>
    ),
  },
  {
    id: "demo",
    title: "Demo mode",
    body: (
      <>
        <p>The full bank is six services plus Kafka, Redis and MySQL, which is not online here. So this site runs a small bank inside your browser: accounts, transfers, the safety check, codes, refunds and top-ups all work.</p>
        <ul>
          <li>The one-time code appears in a pop-up with a Copy button. To be asked for one, send more than 90% of your balance.</li>
          <li>Nothing is saved. Closing the tab clears everything.</li>
          <li>Two sample accounts, Asha Rao (100200300401) and Rohan Mehta (100200300402), are ready to receive money.</li>
        </ul>
      </>
    ),
  },
  {
    id: "built",
    title: "How it is built",
    body: (
      <ul>
        <li>Six Spring Boot services behind an API gateway, talking through Kafka.</li>
        <li>A Kafka saga for every transfer: hold, check, then complete or refund.</li>
        <li>Redis for codes, fraud counts and the rate limit; one MySQL database per service.</li>
        <li>Signed payment webhooks, checked for signature, amount and duplicates.</li>
        <li>A Next.js front end with its own colour, motion and contrast rules, tested in CI.</li>
      </ul>
    ),
  },
];

export default function Features() {
  return <LegalDoc title="What it can do" summary="A practice bank where every transfer is held, checked and explained. Here is what you can try, and what is under it." sections={SECTIONS} other={{ href: "/send", label: "Try sending money" }} />;
}
