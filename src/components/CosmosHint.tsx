import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Hand, MousePointerClick } from "lucide-react";
import {
  COSMOS_FOCUS_EVENT,
  COSMOS_LANDSCAPE_EVENT,
} from "../utils/cosmos/events";

/** Phones and tablets (touch is the main input), read once on mount */
const isTouchFirst = (): boolean =>
  window.matchMedia("(hover: none), (pointer: coarse)").matches;

/**
 * Hint telling visitors how to explore the 360° universe and zoom into galaxies and
 * black holes - worded for the device (mouse, or touch on phones and tablets).
 * It stays until the visitor clicks / taps anywhere, zooms into an object or opens the
 * universe view (whose toolbar takes its place).
 */
const CosmosHint: React.FC = () => {
  const { t } = useTranslation();
  const [isTouch] = useState(isTouchFirst);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const hide = (): void => setIsVisible(false);
    window.addEventListener("pointerdown", hide, { passive: true });
    window.addEventListener(COSMOS_FOCUS_EVENT, hide);
    window.addEventListener(COSMOS_LANDSCAPE_EVENT, hide);
    return () => {
      window.removeEventListener(COSMOS_LANDSCAPE_EVENT, hide);
      window.removeEventListener("pointerdown", hide);
      window.removeEventListener(COSMOS_FOCUS_EVENT, hide);
    };
  }, []);

  const Icon = isTouch ? Hand : MousePointerClick;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.p
          role="status"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          // Phones / tablets: shifted right, clear of the graphics settings button in the corner
          className="pointer-events-none fixed bottom-[20px] left-1/2 z-40 -translate-x-1/2 flex items-center gap-[8px] w-max max-w-[calc(100vw-32px)] max-lg:left-[calc(50%+26px)] max-lg:max-w-[calc(100vw-84px)] rounded-full border border-white/12 bg-slate-950/70 px-[16px] py-[9px] font-manrope-medium text-[12px] sm-md:text-[13px] 4xl:text-[18px] text-slate-300 backdrop-blur-md"
        >
          <Icon
            aria-hidden="true"
            className="size-[16px] shrink-0 text-amber-400"
          />
          {isTouch ? t("cosmos.hintMobile") : t("cosmos.hintDesktop")}
        </motion.p>
      )}
    </AnimatePresence>
  );
};

export default CosmosHint;
