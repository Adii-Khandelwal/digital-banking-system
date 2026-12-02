/** A passbook cover: a spine and ruled lines, the last one brass. */
export default function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="logo-mark" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" fill="none" strokeLinecap="round">
      <rect className="lm-cover" x="1" y="1" width="22" height="22" rx="6" />
      <path className="lm-spine" d="M6 1v22" strokeWidth="1.2" />
      <path className="lm-line" d="M9.5 8h9M9.5 12h9" strokeWidth="1.8" />
      <path className="lm-gold" d="M9.5 16h5.5" strokeWidth="1.8" />
    </svg>
  );
}
