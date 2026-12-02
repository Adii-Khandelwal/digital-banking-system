import { splitMoney } from "@/lib/money";

/** The big balance: rupees large, paise smaller. The accessible name is the plain amount. */
export function Balance({ value }: { value: number }) {
  const { symbol, whole, paise } = splitMoney(value);
  return (
    <p className={`balance${whole.length > 9 ? " long" : ""}`} aria-label={`${symbol}${whole}${paise}`}>
      <span className="sym" aria-hidden="true">
        {symbol}
      </span>
      <span aria-hidden="true">{whole}</span>
      <span className="paise" aria-hidden="true">
        {paise}
      </span>
    </p>
  );
}
