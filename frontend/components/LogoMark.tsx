/** The monogram: a passbook cover with its spine and ruled lines, the last in brass. public/icon.svg mirrors it. */
export default function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="logo-mark" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" fill="none" strokeLinecap="butt">
      <rect className="lm-cover" x="1" y="1" width="22" height="22" rx="3.5" />
      <path className="lm-spine" d="M6.5 1v22" strokeWidth="1" />
      <path className="lm-line" d="M10 8h9M10 12h9" strokeWidth="1.5" />
      <path className="lm-gold" d="M10 16h5.5" strokeWidth="1.5" />
    </svg>
  );
}
