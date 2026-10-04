import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppReadyContext } from "../hooks/useAppReady";

const MIN_DURATION_MS = 900; // long enough to enjoy the animation, short enough not to annoy
const MAX_DURATION_MS = 5000; // safety net: never block the page on a slow network
const FADE_OUT_MS = 700;
// Same responsive candidates as the hero portrait, so the browser picks (and decodes) the same file
const CRITICAL_IMAGE = {
  src: "/assets/images/Einstein-Avatar.webp",
  srcset:
    "/assets/images/Einstein-Avatar-300.webp 300w, /assets/images/Einstein-Avatar.webp 500w",
  sizes: "(min-width: 1920px) 420px, (min-width: 1024px) 250px, 160px",
};

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

type PreloaderProps = {
  children: React.ReactNode;
};

/**
 * Preloader Component
 * The loader markup lives in index.html (visible on the very first paint, before JS).
 * The page renders right away underneath it (fast LCP); once fonts + the hero
 * portrait are ready the loader fades out and `useAppReady()` becomes true.
 */
const Preloader: React.FC<PreloaderProps> = ({ children }) => {
  const { t } = useTranslation();
  const [isReady, setIsReady] = useState(false);

  // Translate the static loader label once i18n is available
  useEffect(() => {
    const label = document.getElementById("preloader-label");
    if (label) label.textContent = t("loader.label");
  }, [t]);

  useEffect(() => {
    let cancelled = false;
    const portrait = new Image();
    portrait.sizes = CRITICAL_IMAGE.sizes;
    portrait.srcset = CRITICAL_IMAGE.srcset;
    portrait.src = CRITICAL_IMAGE.src;

    const assetsReady = Promise.all([
      document.fonts?.ready,
      portrait.decode?.().catch(() => undefined),
      wait(Math.max(0, MIN_DURATION_MS - performance.now())),
    ]);

    Promise.race([assetsReady, wait(MAX_DURATION_MS)]).then(() => {
      if (!cancelled) setIsReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    const loader = document.getElementById("preloader");
    loader?.classList.add("is-hidden");
    const timer = window.setTimeout(() => loader?.remove(), FADE_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [isReady]);

  return (
    <AppReadyContext.Provider value={isReady}>
      {children}
    </AppReadyContext.Provider>
  );
};

export default Preloader;
