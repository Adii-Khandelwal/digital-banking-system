/**
 * Response headers. The only third party is Razorpay checkout, loaded after a click on "Pay"
 * (components/RazorpayButton.tsx). A new origin here means a conscious edit, a test change and a note in Privacy.
 * 'unsafe-inline' stays because Next and React emit inline scripts and styles.
 */
export const RAZORPAY_SCRIPT = "https://checkout.razorpay.com";
export const RAZORPAY_FRAME = "https://api.razorpay.com";

export function csp(): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${RAZORPAY_SCRIPT}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://*.razorpay.com",
    "font-src 'self'",
    `connect-src 'self' ${RAZORPAY_FRAME} https://lumberjack.razorpay.com`,
    `frame-src ${RAZORPAY_FRAME} ${RAZORPAY_SCRIPT}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders() {
  return [
    { key: "Content-Security-Policy", value: csp() },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
}
