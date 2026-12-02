import { describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { CHECK_MS, CODE_WINDOW_MS, createDemoBank, SAMPLE_ACCOUNTS, type Store } from "./demoBank";

const ASHA = SAMPLE_ACCOUNTS[0].accountNumber;

function setup() {
  let raw: string | null = null;
  const store: Store = { get: () => raw, set: (v) => (raw = v), remove: () => (raw = null) };
  let now = new Date("2026-12-02T10:00:00").getTime();
  const bank = createDemoBank(store, () => now);
  const wait = (ms: number) => (now += ms);
  const open = (deposit: number) => bank.createAccount({ accountHolderName: "Test User", email: "t@example.com", phone: "1", accountType: "SAVINGS", initialDeposit: deposit });
  const send = (from: string, amount: number, to = ASHA) => bank.transfer({ senderAccountNumber: from, receiverAccountNumber: to, amount, description: "" });
  return { bank, wait, open, send };
}

describe("demo bank", () => {
  it("opens an account with its deposit and a 12 digit number", async () => {
    const { bank, open } = setup();
    const a = await open(1000);
    expect(a.accountNumber).toMatch(/^\d{12}$/);
    expect((await bank.getAccount(a.accountNumber)).balance).toBe(1000);
  });

  it("answers a missing account with 404", async () => {
    const { bank } = setup();
    await expect(bank.getAccount("000000000000")).rejects.toMatchObject({ status: 404 });
    await expect(bank.getAccount("000000000000")).rejects.toBeInstanceOf(ApiError);
  });

  it("sets the money aside at once, then completes after the check", async () => {
    const { bank, wait, open, send } = setup();
    const a = await open(1000);
    const t = await send(a.accountNumber, 100);
    expect(t.status).toBe("PROCESSING");
    expect((await bank.getAccount(a.accountNumber)).balance).toBe(900);
    wait(CHECK_MS);
    expect((await bank.getTransaction(t.id)).status).toBe("COMPLETED");
    expect((await bank.getAccount(ASHA)).balance).toBe(25100);
  });

  it("rejects too little money, the same account, and a missing receiver", async () => {
    const { open, send } = setup();
    const a = await open(100);
    await expect(send(a.accountNumber, 101)).rejects.toMatchObject({ status: 400 });
    await expect(send(a.accountNumber, 10, a.accountNumber)).rejects.toMatchObject({ status: 400 });
    await expect(send(a.accountNumber, 10, "999999999999")).rejects.toMatchObject({ status: 404 });
  });

  it("holds a transfer of more than 90% of the balance and finishes it with the right code", async () => {
    const { bank, wait, open, send } = setup();
    const a = await open(1000);
    const t = await send(a.accountNumber, 950);
    wait(CHECK_MS);
    expect((await bank.getTransaction(t.id)).status).toBe("PENDING_VERIFICATION");
    const code = (await bank.devOtp(t.id))!;
    expect(code).toMatch(/^\d{6}$/);
    expect((await bank.verifyOtp(t.id, code)).status).toBe("COMPLETED");
    expect((await bank.getAccount(ASHA)).balance).toBe(25950);
  });

  it("a wrong code cancels, refunds and blocks the account", async () => {
    const { bank, wait, open, send } = setup();
    const a = await open(1000);
    const t = await send(a.accountNumber, 950);
    wait(CHECK_MS);
    const wrong = (await bank.devOtp(t.id)) === "000000" ? "111111" : "000000";
    expect((await bank.verifyOtp(t.id, wrong)).status).toBe("FLAGGED");
    const after = await bank.getAccount(a.accountNumber);
    expect(after.balance).toBe(1000);
    expect(after.status).toBe("BLOCKED");
    await expect(send(a.accountNumber, 1)).rejects.toMatchObject({ status: 400 });
  });

  it("cancels and refunds a held transfer nobody confirmed", async () => {
    const { bank, wait, open, send } = setup();
    const a = await open(1000);
    const t = await send(a.accountNumber, 950);
    wait(CODE_WINDOW_MS + 1000);
    expect((await bank.getTransaction(t.id)).status).toBe("FLAGGED");
    expect((await bank.getAccount(a.accountNumber)).balance).toBe(1000);
  });

  it("asks for a code on the sixth transfer within a minute", async () => {
    const { bank, wait, open, send } = setup();
    const a = await open(100000);
    for (let i = 0; i < 5; i++) {
      await send(a.accountNumber, 10);
      wait(1000);
    }
    const sixth = await send(a.accountNumber, 10);
    wait(CHECK_MS);
    expect((await bank.getTransaction(sixth.id)).status).toBe("PENDING_VERIFICATION");
  });

  it("credits a payment a moment after it is paid", async () => {
    const { bank, wait, open } = setup();
    const a = await open(1000);
    const order = await bank.createOrder({ accountNumber: a.accountNumber, amount: 500, description: "Added money" });
    expect((await bank.getPayments(a.accountNumber))[0].status).toBe("CREATED");
    bank.payOrder(order.razorpayOrderId);
    expect((await bank.getPayments(a.accountNumber))[0].status).toBe("PENDING");
    wait(2000);
    expect((await bank.getPayments(a.accountNumber))[0].status).toBe("COMPLETED");
    expect((await bank.getAccount(a.accountNumber)).balance).toBe(1500);
  });

  it("lists sent and received transfers newest first, and forgets everything on reset", async () => {
    const { bank, wait, open, send } = setup();
    const a = await open(1000);
    await send(a.accountNumber, 10);
    wait(2000);
    await send(a.accountNumber, 20);
    expect((await bank.getTransactions(a.accountNumber)).map((t) => t.amount)).toEqual([20, 10]);
    bank.reset();
    await expect(bank.getAccount(a.accountNumber)).rejects.toMatchObject({ status: 404 });
  });
});
