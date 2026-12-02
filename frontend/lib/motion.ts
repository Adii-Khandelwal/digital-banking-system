/** Motion tokens. Mirrored as CSS custom properties in app/globals.css; lib/motion.test.ts fails if they differ. */
export const DUR = { fast: 120, base: 200, slow: 320, page: 160, reveal: 560, pulse: 1400, reduced: 80, stamp: 480 } as const;
export const EASE = { out: "cubic-bezier(0.23, 1, 0.32, 1)", inOut: "cubic-bezier(0.645, 0.045, 0.355, 1)" } as const;
