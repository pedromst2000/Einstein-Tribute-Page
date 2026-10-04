import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Download, Share, SquarePlus } from "lucide-react";
import { useInstallPrompt } from "../../../hooks/useInstallPrompt";

/**
 * "Install app" button (PWA).
 * Chromium browsers open the native dialog; on iPhone/iPad a small popover
 * explains Share → Add to Home Screen. Hidden once the app is installed.
 */
const InstallButton: React.FC = () => {
  const { t } = useTranslation();
  const { canInstall, isIOS, install } = useInstallPrompt();
  const [showSteps, setShowSteps] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSteps) return;
    const close = (event: MouseEvent): void => {
      if (!containerRef.current?.contains(event.target as Node))
        setShowSteps(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [showSteps]);

  if (!canInstall) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => (isIOS ? setShowSteps((open) => !open) : install())}
        aria-expanded={isIOS ? showSteps : undefined}
        aria-label={t("install.button")}
        className="flex items-center gap-[8px] h-[38px] 4xl:h-[52px] px-[10px] sm-md:px-[14px] 4xl:px-[18px] rounded-full border border-amber-500/40 bg-amber-500/10 font-manrope-semibold text-[13px] 4xl:text-[18px] text-amber-300 transition-colors hover:bg-amber-500/20 hover:border-amber-400 cursor-pointer"
      >
        <Download aria-hidden="true" className="size-[16px] 4xl:size-[22px]" />
        <span className="hidden sm-md:inline">{t("install.button")}</span>
      </button>

      <AnimatePresence>
        {showSteps && (
          <motion.div
            role="dialog"
            aria-label={t("install.button")}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="absolute right-0 top-[calc(100%+10px)] w-[250px] rounded-[16px] border border-white/10 bg-slate-950/95 p-[16px] text-left"
          >
            <p className="font-neue-montreal-bold text-[15px] text-white">
              {t("install.iosTitle")}
            </p>
            <ol className="mt-[10px] flex flex-col gap-[8px] font-manrope-regular text-[13px] leading-[20px] text-slate-300">
              <li className="flex items-center gap-[8px]">
                <Share
                  aria-hidden="true"
                  className="size-[16px] shrink-0 text-blue-400"
                />
                {t("install.iosStep1")}
              </li>
              <li className="flex items-center gap-[8px]">
                <SquarePlus
                  aria-hidden="true"
                  className="size-[16px] shrink-0 text-amber-400"
                />
                {t("install.iosStep2")}
              </li>
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default InstallButton;
