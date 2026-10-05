import React, { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ZoomIn, ZoomOut } from "lucide-react";
import { landscape } from "../utils/cosmos/landscape";
import {
  COSMOS_FOCUS_EVENT,
  COSMOS_ZOOM_EVENT,
  type CosmosObjectDetail,
  type CosmosZoomDetail,
} from "../utils/cosmos/events";

const zoom = (factor: number): void => {
  window.dispatchEvent(
    new CustomEvent<CosmosZoomDetail>(COSMOS_ZOOM_EVENT, {
      detail: { factor },
    }),
  );
};

/**
 * Landscape mode toolbar: zoom the whole sky in / out and go back to the page.
 * Steps aside while a black hole or a galaxy is being explored (its card takes over).
 */
const CosmosLandscapeBar: React.FC = () => {
  const { t } = useTranslation();
  const isActive = useSyncExternalStore(
    landscape.subscribe,
    landscape.isActive,
  );
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    const handleFocus = (event: Event): void =>
      setIsFocused(
        (event as CustomEvent<CosmosObjectDetail>).detail.object !== null,
      );
    // Esc also works without the 3D scene (no WebGL)
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && landscape.isActive() && !isFocused)
        landscape.set(false);
    };
    window.addEventListener(COSMOS_FOCUS_EVENT, handleFocus);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener(COSMOS_FOCUS_EVENT, handleFocus);
      window.removeEventListener("keydown", handleKey);
    };
  }, [isFocused]);

  const buttonClasses =
    "flex items-center justify-center size-[44px] 4xl:size-[58px] rounded-full border border-white/15 bg-white/5 text-white transition-colors duration-300 hover:border-blue-400/70 hover:text-blue-300 cursor-pointer";

  return (
    <AnimatePresence>
      {isActive && !isFocused && (
        <motion.div
          role="toolbar"
          aria-label={t("landscape.toolbar")}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="fixed bottom-[20px] sm-md:bottom-[32px] left-1/2 z-[70] -translate-x-1/2 flex items-center gap-[10px] 4xl:gap-[14px] rounded-full border border-white/12 bg-slate-950/75 p-[8px] 4xl:p-[12px] backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => zoom(1.35)}
            aria-label={t("cosmos.explore.zoomOut")}
            title={t("cosmos.explore.zoomOut")}
            className={buttonClasses}
          >
            <ZoomOut
              aria-hidden="true"
              className="size-[18px] 4xl:size-[24px]"
            />
          </button>
          <button
            type="button"
            onClick={() => landscape.set(false)}
            className="flex items-center gap-[8px] h-[44px] 4xl:h-[58px] rounded-full border border-amber-500/50 bg-amber-500/10 px-[16px] 4xl:px-[22px] font-manrope-semibold text-[13px] 4xl:text-[17px] text-amber-300 transition-colors duration-300 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft
              aria-hidden="true"
              className="size-[16px] 4xl:size-[20px]"
            />
            {t("landscape.exit")}
          </button>
          <button
            type="button"
            onClick={() => zoom(0.74)}
            aria-label={t("cosmos.explore.zoomIn")}
            title={t("cosmos.explore.zoomIn")}
            className={buttonClasses}
          >
            <ZoomIn
              aria-hidden="true"
              className="size-[18px] 4xl:size-[24px]"
            />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CosmosLandscapeBar;
