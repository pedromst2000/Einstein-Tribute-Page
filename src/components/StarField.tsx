import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useAppReady } from "../hooks/useAppReady";
import { useIsTouchDevice } from "../hooks/useIsTouchDevice";
import CosmosCursor from "./CosmosCursor";
import CosmosHint from "./CosmosHint";
import CosmosExplore from "./CosmosExplore";
import CosmosWaveToast from "./CosmosWaveToast";
import {
  classifyGpu,
  currentOptions,
  profileFor,
  quality,
} from "../utils/cosmos/quality";

/**
 * Whether WebGL works here. The same probe classifies the GPU for the automatic graphics
 * preset (a weak or software GPU gets a lighter universe), then frees its context
 */
const supportsWebGL = (): boolean => {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) return false;
    classifyGpu(gl);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
};

/**
 * StarField Component - the living universe behind every page.
 * The dark universe gradient (CSS) paints instantly; the 3D WebGL scene (three.js)
 * is downloaded only after the page is ready, so it never delays the first render,
 * and fades in smoothly. Visitors can drag (or swipe) the sky to look around 360°.
 */
const StarField: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isAppReady = useAppReady();
  const [isVisible, setIsVisible] = useState(false);
  const isTouch = useIsTouchDevice();
  const [isInteractive] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  // Graphics settings: a new preset rebuilds the universe with its own level of detail
  // Graphics options in use (the automatic preset may step down on a struggling device).
  // Only the options of the 3D sky rebuild it; page animations and glass do not
  const options = useSyncExternalStore(quality.subscribe, currentOptions);
  const { universe, resolution, effects, fps } = options;

  useEffect(() => {
    if (!isAppReady || !canvasRef.current) return;

    const canvas = canvasRef.current;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const isDesktop = window.matchMedia(
      "(min-width: 1024px) and (pointer: fine)",
    ).matches;

    // three.js lives in its own chunk, loaded when the browser is idle
    const load = (): void => {
      // Probed here, in idle time (a WebGL context is costly). If the GPU turns out to be
      // weak, the automatic preset steps down and this effect runs again with it
      const before = currentOptions();
      if (!supportsWebGL() || cancelled || currentOptions() !== before) return;
      import("../utils/cosmosScene").then(({ default: createCosmosScene }) => {
        if (cancelled) return;
        cleanup = createCosmosScene(canvas, {
          animate: !prefersReducedMotion,
          lowPower: !isDesktop,
          profile: profileFor({
            ...options,
            universe,
            resolution,
            effects,
            fps,
          }),
          onStruggle: () => quality.degrade(),
        });
        setIsVisible(true);
      });
    };
    const hasIdleCallback = "requestIdleCallback" in window;
    const idleId = hasIdleCallback
      ? window.requestIdleCallback(load, { timeout: 1500 })
      : window.setTimeout(load, 300);

    return () => {
      cancelled = true;
      if (hasIdleCallback) window.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt only when the sky changes
  }, [isAppReady, universe, resolution, effects, fps]);

  return (
    <>
      <div
        aria-hidden="true"
        className="universe-radial fixed inset-0 w-full h-full overflow-hidden pointer-events-none"
      >
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full transition-opacity duration-[1500ms] ${
            isVisible ? "opacity-100" : "opacity-0"
          }`}
        />
        {/* Darkens the middle behind the content: keeps text readable over a rich sky */}
        <div className="cosmos-vignette absolute inset-0" />
      </div>
      {/* 360° look-around affordances (only once the 3D universe is running) */}
      {isVisible && isInteractive && (
        <>
          {!isTouch && <CosmosCursor />}
          <CosmosHint />
          <CosmosExplore />
          <CosmosWaveToast />
        </>
      )}
    </>
  );
};

export default StarField;
