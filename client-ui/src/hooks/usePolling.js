import { useEffect, useRef } from "react";

/**
 * Calls `callback` every `intervalMs` while the page is mounted and the browser tab is visible.
 *
 * - The latest callback is always used, so it can safely close over changing state.
 * - `immediate` (default true) also runs it once on mount.
 * - `enabled` (default true) lets a page pause polling.
 */
export function usePolling(callback, intervalMs, { immediate = true, enabled = true } = {}) {
  const latest = useRef(callback);
  const inFlight = useRef(false);

  useEffect(() => {
    latest.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return undefined;

    const run = async () => {
      if (document.hidden || inFlight.current) return;
      inFlight.current = true;
      try {
        await latest.current();
      } finally {
        inFlight.current = false;
      }
    };

    if (immediate) run();

    const id = setInterval(() => {
      run();
    }, intervalMs);

    return () => clearInterval(id);
  }, [intervalMs, immediate, enabled]);
}
