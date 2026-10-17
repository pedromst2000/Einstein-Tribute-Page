import { useEffect, useState } from "react";

/**
 * True once the browser is idle after the first paint (or after `timeout` ms at the
 * latest): heavy parts below the fold mount then, so they never delay the first screen
 */
export const useIdleMount = (timeout = 1200): boolean => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => setReady(true), { timeout });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setReady(true), 200);
    return () => window.clearTimeout(id);
  }, [timeout]);

  return ready;
};
