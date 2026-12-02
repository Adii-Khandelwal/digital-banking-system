const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function below100(n: number): string {
  return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
}
function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? ONES[h] + " hundred" : "", r ? (h ? "and " : "") + below100(r) : ""].filter(Boolean).join(" ");
}

/** 1250 -> "one thousand two hundred and fifty", in the Indian system (lakh, crore). */
export function numberWords(n: number): string {
  if (n === 0) return "zero";
  const parts: string[] = [];
  let rest = Math.floor(n);
  for (const [unit, name] of [[10000000, "crore"], [100000, "lakh"], [1000, "thousand"]] as const) {
    const q = Math.floor(rest / unit);
    if (q) parts.push((q >= 100 && unit === 10000000 ? numberWords(q) : below1000(q)) + " " + name);
    rest %= unit;
  }
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

/** For screen readers: 500 -> "five hundred rupees", 12.5 -> "twelve rupees and fifty paise". */
export function moneyWords(amount: number): string {
  const neg = amount < 0;
  const cents = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(cents / 100);
  const paise = cents % 100;
  const r = rupees ? `${numberWords(rupees)} ${rupees === 1 ? "rupee" : "rupees"}` : "";
  const p = paise ? `${numberWords(paise)} paise` : "";
  const out = r && p ? `${r} and ${p}` : r || p || "zero rupees";
  return neg ? "minus " + out : out;
}
