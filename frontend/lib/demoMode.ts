// The live preview has no bank behind it, so the whole app runs inside the browser instead (lib/demoBank.ts).
// next.config.ts turns this on for a Vercel build with no GATEWAY_URL; locally: NEXT_PUBLIC_DEMO=true npm run dev.
// It is a build-time value, so the server and the browser always agree.
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "true";
export const isDemo = () => DEMO;
export const useDemo = () => DEMO;
