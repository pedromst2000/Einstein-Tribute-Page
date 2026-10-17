import { useSyncExternalStore } from "react";
import {
  currentOptions,
  quality,
  type MotionLevel,
} from "../utils/cosmos/quality";

const motionLevel = (): MotionLevel => currentOptions().motion;

/**
 * Scroll animations of the page (graphics settings): "full" (blur, squeeze, 3D turns),
 * "reduced" (a simple fade and slide - no filters to repaint on a slow CPU) or "off"
 * (everything in place, nothing recomputed while scrolling)
 */
export const useMotionLevel = (): MotionLevel =>
  useSyncExternalStore(quality.subscribe, motionLevel, () => "full");
