import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ZoomIn, ZoomOut } from "lucide-react";
import {
  COSMOS_EXIT_EVENT,
  COSMOS_FOCUS_EVENT,
  COSMOS_ZOOM_EVENT,
  type CosmosAccent,
  type CosmosObject,
  type CosmosObjectDetail,
  type CosmosZoomDetail,
} from "../utils/cosmos/events";
import { useCosmosObjectText } from "../hooks/useCosmosObjectText";

const EXPLORE_CLASS = "cosmos-explore";

/** Accent identity of the timeline (amber stays reserved for the call to action) */
const ACCENT_STYLES: Record<
  CosmosAccent,
  { label: string; title: string; bar: string; border: string; button: string }
> = {
  purple: {
    label: "text-violet-300",
    title: "text-violet-400",
    bar: "bg-violet-400",
    border: "border-violet-400/25",
    button: "hover:border-violet-400/70 hover:text-violet-300",
  },
  blue: {
    label: "text-blue-300",
    title: "text-blue-400",
    bar: "bg-blue-400",
    border: "border-blue-400/25",
    button: "hover:border-blue-400/70 hover:text-blue-300",
  },
  cosmic: {
    label: "text-violet-300",
    title:
      "bg-gradient-to-r from-violet-400 via-blue-400 to-blue-300 bg-clip-text text-transparent",
    bar: "cosmic-line-horizontal",
    border: "border-blue-400/25",
    button: "hover:border-blue-400/70 hover:text-blue-300",
  },
};

const zoom = (factor: number): void => {
  window.dispatchEvent(
    new CustomEvent<CosmosZoomDetail>(COSMOS_ZOOM_EVENT, {
      detail: { factor },
    }),
  );
};

/**
 * Explore mode: after clicking a black hole or a galaxy, the camera glides and zooms into it,
 * the page content fades away and this card tells what the visitor is looking at
 * (zoom in / out with the buttons or the mouse wheel, Esc or "back" to return).
 */
const CosmosExplore: React.FC = () => {
  const { t } = useTranslation();
  const [focused, setFocused] = useState<CosmosObject | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const text = useCosmosObjectText(focused);

  useEffect(() => {
    const handleFocus = (event: Event): void => {
      const { object } = (event as CustomEvent<CosmosObjectDetail>).detail;
      setFocused(object);
      document.documentElement.classList.toggle(EXPLORE_CLASS, object !== null);
    };
    window.addEventListener(COSMOS_FOCUS_EVENT, handleFocus);
    return () => {
      window.removeEventListener(COSMOS_FOCUS_EVENT, handleFocus);
      document.documentElement.classList.remove(EXPLORE_CLASS);
    };
  }, []);

  // Keyboard users land on the "back" button
  useEffect(() => {
    if (focused) backRef.current?.focus({ preventScroll: true });
  }, [focused]);

  const styles = ACCENT_STYLES[focused?.accent ?? "purple"];
  const buttonClasses = `flex items-center justify-center size-[34px] sm-md:size-[40px] 4xl:size-[52px] rounded-full border border-white/15 bg-white/5 text-white transition-colors duration-300 cursor-pointer ${styles.button}`;

  return (
    <AnimatePresence>
      {focused && text && (
        <motion.section
          key={focused.id}
          role="region"
          aria-label={t("cosmos.explore.region")}
          aria-live="polite"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.6, delay: 0.4, ease: "easeOut" }}
          // Phones held sideways (short screens): a smaller card on the left half, the
          // object is moved to the right of it by the 3D scene
          className={`fixed bottom-[12px] left-[12px] right-[12px] sm-md:right-auto sm-md:bottom-[32px] sm-md:left-[32px] lg:left-[100px] 4xl:left-[136px] z-[70] sm-md:max-w-[420px] 4xl:max-w-[560px] max-h-[calc(100dvh-32px)] overflow-y-auto rounded-[18px] sm-md:rounded-[20px] border bg-slate-950/75 p-[14px] sm-md:p-[20px] 4xl:p-[28px] backdrop-blur-md [@media(max-height:520px)_and_(orientation:landscape)]:right-auto [@media(max-height:520px)_and_(orientation:landscape)]:bottom-[12px] [@media(max-height:520px)_and_(orientation:landscape)]:left-[12px] [@media(max-height:520px)_and_(orientation:landscape)]:max-w-[44vw] [@media(max-height:520px)_and_(orientation:landscape)]:p-[14px] ${styles.border}`}
        >
          <span
            aria-hidden="true"
            className={`absolute left-0 top-0 h-[2px] w-full ${styles.bar}`}
          />
          <p
            className={`font-manrope-semibold text-[11px] 4xl:text-[14px] uppercase tracking-[0.16em] ${styles.label}`}
          >
            {text.type}
          </p>
          <h2
            className={`mt-[4px] sm-md:mt-[6px] font-neue-montreal-bold text-[18px] leading-[23px] sm-md:text-[22px] sm-md:leading-[28px] 4xl:text-[30px] 4xl:leading-[38px] ${styles.title}`}
          >
            {text.name}
          </h2>
          <p className="mt-[6px] sm-md:mt-[8px] font-manrope-regular text-[12.5px] leading-[19px] sm-md:text-[14px] sm-md:leading-[22px] 4xl:text-[18px] 4xl:leading-[28px] text-slate-300">
            {text.fact}
          </p>

          <div className="mt-[12px] sm-md:mt-[16px] flex items-center gap-[8px] sm-md:gap-[10px]">
            <button
              ref={backRef}
              type="button"
              onClick={() => window.dispatchEvent(new Event(COSMOS_EXIT_EVENT))}
              className="flex items-center gap-[8px] h-[34px] sm-md:h-[40px] 4xl:h-[52px] rounded-full border border-amber-500/50 bg-amber-500/10 px-[12px] sm-md:px-[14px] font-manrope-semibold text-[12px] sm-md:text-[13px] 4xl:text-[17px] text-amber-300 transition-colors duration-300 hover:bg-amber-500/20 cursor-pointer"
            >
              <ArrowLeft aria-hidden="true" className="size-[16px]" />
              {t("cosmos.explore.back")}
            </button>
            <button
              type="button"
              onClick={() => zoom(0.7)}
              aria-label={t("cosmos.explore.zoomIn")}
              className={buttonClasses}
            >
              <ZoomIn aria-hidden="true" className="size-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => zoom(1.45)}
              aria-label={t("cosmos.explore.zoomOut")}
              className={buttonClasses}
            >
              <ZoomOut aria-hidden="true" className="size-[18px]" />
            </button>
            <span className="ml-auto hidden lg:inline font-manrope-medium text-[11px] text-slate-500">
              {t("cosmos.explore.escape")}
            </span>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};

export default CosmosExplore;
