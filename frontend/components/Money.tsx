import { splitMoney } from "@/lib/money";
import { moneyWords } from "@/lib/words";

/**
 * An amount set like a printed figure: a small raised rupee sign, the rupees, then the paise lighter and smaller.
 * Screen readers get the amount in words; the typeset parts are hidden from them.
 */
export function Money({ value, sign, className }: { value: number; sign?: "+" | "-" | "none"; className?: string }) {
  const { symbol, whole, paise } = splitMoney(Math.abs(value));
  const mark = sign === "+" ? "+" : sign === "-" ? "−" : "";
  return (
    <span className={`money${className ? " " + className : ""}`}>
      <span className="sr-only">{(sign === "-" ? "minus " : "") + moneyWords(Math.abs(value))}</span>
      <span aria-hidden="true" className="money-fig">
        {mark && <span className="money-sign">{mark}</span>}
        <span className="money-sym">{symbol}</span>
        <span className="money-whole">{whole}</span>
        <span className="money-paise">{paise}</span>
      </span>
    </span>
  );
}

/** The big balance. */
export function Balance({ value }: { value: number }) {
  const long = splitMoney(value).whole.length > 9;
  return (
    <p className={`balance${long ? " long" : ""}`}>
      <Money value={value} />
    </p>
  );
}
