import { avatarText, avatarTint } from "@/lib/avatar";

/**
 * Initials, or the last four digits of an account number, on a tint picked from a stable hash.
 * Decorative: always put the name or number as text beside it.
 */
export default function Avatar({ name, digits, size = 36, className }: { name?: string; digits?: string; size?: number; className?: string }) {
  const text = avatarText(name, digits);
  const tint = avatarTint(digits || name || "");
  return (
    <span
      className={`avatar av-${tint}${digits ? " avatar-digits" : ""}${className ? " " + className : ""}`}
      style={{ width: size, height: size, fontSize: `${(size * (text.length > 2 ? 0.3 : 0.4)) / 16}rem` }}
      aria-hidden="true"
    >
      {text}
    </span>
  );
}
