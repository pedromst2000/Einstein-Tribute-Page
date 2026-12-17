import { startTransition, useEffect, useState } from "react";

/**
 * True once the browser is idle after the first paint (or after `timeout` ms at the
 * latest): heavy parts below the fold mount then, so they never delay the first screen.
 * They render as a transition: React builds them in small slices and lets clicks,
 * scrolling and the 3D sky run in between, instead of one long freeze on slow phones
 */
export const useIdleMount = (timeout = 1200): boolean => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mount = (): void => startTransition(() => setReady(true));
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(mount, { timeout });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(mount, 200);
    return () => window.clearTimeout(id);
  }, [timeout]);

  return ready;
};
