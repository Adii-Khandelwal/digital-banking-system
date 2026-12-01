/** Three ruled lines of a passbook page, the last one shorter. Takes the text colour. */
export default function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="logo-mark" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" fill="currentColor">
      <rect x="3" y="5" width="18" height="3" rx="1" />
      <rect x="3" y="10.5" width="18" height="3" rx="1" />
      <rect x="3" y="16" width="11" height="3" rx="1" />
    </svg>
  );
}
