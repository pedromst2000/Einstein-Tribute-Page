import { useEffect } from "react";
import { cosmicSound } from "../utils/cosmos/sound";

/** Browsers start audio only after one of these gestures */
const GESTURES = ["pointerdown", "keydown", "touchend", "wheel"] as const;

/**
 * The sound of the universe on every page (home, 404): it starts right away when the
 * browser allows it, otherwise with the visitor's first click, tap, key or scroll
 */
export const useSoundUnlock = (): void => {
  useEffect(() => {
    cosmicSound.start();
    const unlock = (): void => {
      cosmicSound.unlock();
      if (!cosmicSound.isBlocked())
        GESTURES.forEach((name) => window.removeEventListener(name, unlock));
    };
    GESTURES.forEach((name) =>
      window.addEventListener(name, unlock, { passive: true }),
    );
    return () =>
      GESTURES.forEach((name) => window.removeEventListener(name, unlock));
  }, []);
};
