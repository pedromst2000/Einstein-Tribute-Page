import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";
import { useInstallPrompt } from "../../../hooks/useInstallPrompt";

type InstallButtonProps = {
  /** "header": pill button (tablets / desktop); "menu": a row of the mobile menu */
  variant?: "header" | "menu";
};

/**
 * "Install app" button (PWA).
 * Chromium browsers open the native dialog; on iPhone/iPad a small popover
 * (inline steps in the mobile menu) explains Share → Add to Home Screen.
 * Hidden once the app is installed.
 */
const InstallButton: React.FC<InstallButtonProps> = ({
  variant = "header",
}) => {
  const { t } = useTranslation();
  const { canInstall, installed, canPrompt, isIOS, install } =
    useInstallPrompt();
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

  // The mobile menu always offers it (unless installed): when the browser has no
  // install dialog to open, the button shows the manual steps instead
  if (variant === "menu" ? installed : !canInstall) return null;

  const manualSteps = (
    <ol className="mt-[10px] flex flex-col gap-[8px] font-manrope-regular text-[13px] leading-[20px] text-slate-300">
      <li className="flex items-center gap-[8px]">
        <EllipsisVertical
          aria-hidden="true"
          className="size-[16px] shrink-0 text-blue-400"
        />
        {t("install.manualStep1")}
      </li>
      <li className="flex items-center gap-[8px]">
        <SquarePlus
          aria-hidden="true"
          className="size-[16px] shrink-0 text-amber-400"
        />
        {t("install.manualStep2")}
      </li>
    </ol>
  );

  const steps = (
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
  );

  if (variant === "menu") {
    const needsSteps = isIOS || !canPrompt;
    return (
      <li className="border-t border-white/6 pt-[14px] pb-[4px]">
        {/* Amber call to action, like the other CTAs of the page */}
        <button
          type="button"
          onClick={() =>
            needsSteps ? setShowSteps((open) => !open) : install()
          }
          aria-expanded={needsSteps ? showSteps : undefined}
          className="flex w-full h-[48px] items-center justify-center gap-[10px] rounded-[14px] border border-amber-500/50 bg-amber-500/10 font-manrope-semibold text-[15px] tracking-[0.04em] text-amber-300 shadow-[0_0_24px_-10px_rgba(245,158,11,0.7)] transition-colors duration-300 hover:bg-amber-500/20 hover:border-amber-400 active:bg-amber-500/25 cursor-pointer"
        >
          <Download aria-hidden="true" className="size-[17px]" />
          {t("install.button")}
        </button>
        {needsSteps && showSteps && (
          <div className="px-[6px] pb-[8px]">{isIOS ? steps : manualSteps}</div>
        )}
      </li>
    );
  }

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
            {steps}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default InstallButton;
