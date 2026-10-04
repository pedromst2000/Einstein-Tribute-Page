import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Waves } from "lucide-react";
import { GRAVITATIONAL_WAVE_EVENT } from "../utils/cosmos/events";

const VISIBLE_MS = 8000;

/** Explains the gravitational wave rippling across the sky - every time one appears */
const CosmosWaveToast: React.FC = () => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let timer = 0;
    const show = (): void => {
      window.clearTimeout(timer);
      setIsVisible(true);
      timer = window.setTimeout(() => setIsVisible(false), VISIBLE_MS);
    };
    window.addEventListener(GRAVITATIONAL_WAVE_EVENT, show);
    return () => {
      window.removeEventListener(GRAVITATIONAL_WAVE_EVENT, show);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="pointer-events-none fixed top-[84px] sm-md:top-[92px] right-[16px] left-[16px] sm-md:left-auto z-40 sm-md:max-w-[380px] 4xl:max-w-[500px] flex gap-[12px] rounded-[16px] border border-blue-400/20 bg-slate-950/75 p-[14px] 4xl:p-[20px] backdrop-blur-md"
        >
          <Waves
            aria-hidden="true"
            className="mt-[2px] size-[20px] shrink-0 text-blue-300"
          />
          <div>
            <p className="font-manrope-semibold text-[13px] 4xl:text-[17px] text-white">
              {t("cosmos.wave.title")}
            </p>
            <p className="mt-[4px] font-manrope-regular text-[12px] leading-[18px] 4xl:text-[15px] 4xl:leading-[23px] text-slate-300">
              {t("cosmos.wave.text")}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CosmosWaveToast;
