import type { Metadata } from "next";
import PageTitle from "@/components/PageTitle";
import s from "../legal.module.css";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return (
    <main className={`page ${s.doc}`}>
      <PageTitle>Terms</PageTitle>
      <p className={s.summary}>This is a practice bank. No real money is used, and nothing here is guaranteed.</p>

      <section className={s.sec}>
        <h2>What this is</h2>
        <div className={s.body}>
          <p>Passbook is a learning project, run by whoever set it up. You can open an account, add money and send money to see how a bank works.</p>
        </div>
      </section>

      <section className={s.sec}>
        <h2>No real money</h2>
        <div className={s.body}>
          <p>Balances are practice numbers. When you add money, nobody is charged. Please do not enter a real card.</p>
        </div>
      </section>

      <section className={s.sec}>
        <h2>Safety rules</h2>
        <div className={s.body}>
          <ul>
            <li>If a transfer looks unusual, we ask for a one-time code before it goes through.</li>
            <li>A code works for 5 minutes. A wrong code cancels the transfer, returns your money and blocks the account until you contact the bank.</li>
            <li>If you do too much too fast, we ask you to wait a few seconds.</li>
          </ul>
        </div>
      </section>

      <section className={s.sec}>
        <h2>No promises</h2>
        <div className={s.body}>
          <p>We provide this as it is. Accounts and transactions can be lost at any time when the practice data is cleared.</p>
        </div>
      </section>
    </main>
  );
}
