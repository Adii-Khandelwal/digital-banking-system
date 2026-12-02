import LogoMark from "./LogoMark";

/** "Pass" upright, "book" in italic like a spine title, and a brass ledger rule under the word. */
export default function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span className="wordmark">
      <LogoMark size={size} />
      <span className="wordmark-text" aria-label="Passbook">
        <span aria-hidden="true">
          Pass<em>book</em>
        </span>
      </span>
    </span>
  );
}
