export const OTP_LENGTH = 6;

/** Keep the digits, drop the rest, cap at the code length. Used by typing and by paste. */
export function cleanOtp(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, OTP_LENGTH);
}

export const isCompleteOtp = (s: string) => /^\d{6}$/.test(s);

/** The six cell values for a code typed so far. */
export function toCells(code: string): string[] {
  return Array.from({ length: OTP_LENGTH }, (_, i) => code[i] ?? "");
}
