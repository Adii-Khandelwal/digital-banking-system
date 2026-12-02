import type { Metadata } from "next";
import LegalDoc, { type LegalSection } from "../LegalDoc";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS: LegalSection[] = [
    {
      id: "keep",
      title: "What we keep",
      body: (
        <>
          <p>Your name, email, phone number and account details, with your balance and your transactions. We use them only to run your account.</p>
        </>
      ),
    },
    {
      id: "browser",
      title: "What your browser remembers",
      body: (
        <>
          <ul>
            <li>Your account number, so you do not have to type it again. Choose Switch account to remove it.</li>
            <li>Whether you prefer the light or dark look.</li>
          </ul>
        </>
      ),
    },
    {
      id: "payments",
      title: "Payments",
      body: (
        <>
          <p>Payments are handled by our payment partner, Razorpay. Their window opens only when you press Continue to payment. You enter your card details there and they never reach us. Razorpay looks after them under its own privacy policy.</p>
        </>
      ),
    },
    {
      id: "else",
      title: "Everything else",
      body: (
        <>
          <p>No ads and no tracking. We do not share your details with anyone else.</p>
        </>
      ),
    },
];

export default function Privacy() {
  return <LegalDoc title="Privacy" summary="We keep only what you give us to open an account. We show no ads and do not track you. This is a practice bank and no real money is used." sections={SECTIONS} other={{ href: "/terms", label: "Read the terms" }} />;
}
