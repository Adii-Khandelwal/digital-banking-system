import type { Metadata } from "next";
import PageTitle from "@/components/PageTitle";
import s from "../legal.module.css";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <main className={`page ${s.doc}`}>
      <PageTitle>Privacy</PageTitle>
      <p className={s.summary}>We keep only what you give us to open an account. We show no ads and do not track you. This is a practice bank and no real money is used.</p>

      <section className={s.sec}>
        <h2>What we keep</h2>
        <div className={s.body}>
          <p>Your name, email, phone number and account details, with your balance and your transactions. We use them only to run your account.</p>
        </div>
      </section>

      <section className={s.sec}>
        <h2>What your browser remembers</h2>
        <div className={s.body}>
          <ul>
            <li>Your account number, so you do not have to type it again. Choose Switch account to remove it.</li>
            <li>Whether you prefer the light or dark look.</li>
          </ul>
        </div>
      </section>

      <section className={s.sec}>
        <h2>Payments</h2>
        <div className={s.body}>
          <p>Payments are handled by our payment partner, Razorpay. Their window opens only when you press Continue to payment. You enter your card details there and they never reach us. Razorpay looks after them under its own privacy policy.</p>
        </div>
      </section>

      <section className={s.sec}>
        <h2>Everything else</h2>
        <div className={s.body}>
          <p>No ads and no tracking. We do not share your details with anyone else.</p>
        </div>
      </section>
    </main>
  );
}
