/** Every query word must match at the start of a word in the text (so "bob" finds "Bob Test" but not "Jacob"). */
export function matchesAll(text: string, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = text.toLowerCase();
  return words.every((w) => hay.startsWith(w) || hay.includes(` ${w}`) || hay.includes(`-${w}`));
}
