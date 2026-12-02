import type { Metadata } from "next";
import LegalDoc, { type LegalSection } from "../LegalDoc";

export const metadata: Metadata = { title: "Terms" };

const SECTIONS: LegalSection[] = [
    {
      id: "what",
      title: "What this is",
      body: (
        <>
          <p>Passbook is a learning project, run by whoever set it up. You can open an account, add money and send money to see how a bank works.</p>
        </>
      ),
    },
    {
      id: "money",
      title: "No real money",
      body: (
        <>
          <p>Balances are practice numbers. When you add money, nobody is charged. Please do not enter a real card.</p>
        </>
      ),
    },
    {
      id: "safety",
      title: "Safety rules",
      body: (
        <>
          <ul>
            <li>If a transfer looks unusual, we ask for a one-time code before it goes through.</li>
            <li>A code works for 5 minutes. A wrong code cancels the transfer, returns your money and blocks the account until you contact the bank.</li>
            <li>If you do too much too fast, we ask you to wait a few seconds.</li>
          </ul>
        </>
      ),
    },
    {
      id: "promises",
      title: "No promises",
      body: (
        <>
          <p>We provide this as it is. Accounts and transactions can be lost at any time when the practice data is cleared.</p>
        </>
      ),
    },
];

export default function Terms() {
  return <LegalDoc title="Terms" summary="This is a practice bank. No real money is used, and nothing here is guaranteed." sections={SECTIONS} other={{ href: "/privacy", label: "Read how we handle your details" }} />;
}
