/** What an avatar shows: the last four digits of an account number, else up to two initials. */
export function avatarText(name?: string, digits?: string): string {
  const d = (digits ?? "").replace(/\D/g, "");
  if (d) return d.slice(-4);
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? "") : "";
  return (first + last).toLocaleUpperCase();
}

/** A stable tint 1..6 from the input, so the same person always gets the same colour. */
export function avatarTint(key: string): number {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) >>> 0;
  return (h % 6) + 1;
}
