import { useEffect, useRef } from "react";

/**
 * Calls `tick` every `ms` while `active`, then stops after `maxMs` so a stuck service does not poll forever.
 * `tick` is read through a ref, so a new function each render does not restart the timer.
 */
export function usePoll(tick: () => void | Promise<void>, active: boolean, ms: number, maxMs = 90_000) {
  const ref = useRef(tick);
  useEffect(() => {
    ref.current = tick;
  });
  useEffect(() => {
    if (!active) return;
    const started = Date.now();
    const id = setInterval(() => {
      if (Date.now() - started > maxMs) return clearInterval(id);
      void ref.current();
    }, ms);
    return () => clearInterval(id);
  }, [active, ms, maxMs]);
}
