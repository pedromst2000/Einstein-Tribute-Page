import { useEffect, useState } from "react";

/** Frames per second of the page, averaged over half a second (0 until measured) */
export const useFps = (active = true): number => {
  const [fps, setFps] = useState(0);

  useEffect(() => {
    if (!active) return;
    let frameId = 0;
    let frames = 0;
    let since = performance.now();
    const tick = (now: number): void => {
      frames += 1;
      if (now - since >= 500) {
        setFps(Math.round((frames * 1000) / (now - since)));
        frames = 0;
        since = now;
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [active]);

  return fps;
};

/** Colour of a frame rate: smooth, acceptable, struggling */
export const fpsColor = (fps: number): string =>
  fps >= 50
    ? "text-emerald-300"
    : fps >= 30
      ? "text-amber-300"
      : "text-rose-300";
