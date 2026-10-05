import React, {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import { cosmicSound } from "../utils/cosmos/sound";

/** Browsers start audio only after one of these gestures */
const GESTURES = ["pointerdown", "keydown", "touchend"] as const;

type SoundControlProps = {
  /** "corner": large button in the bottom-left corner (≥ 1024px); "header": in the header */
  placement: "corner" | "header";
};

const BUTTON_SIZES = {
  corner: "size-[52px] 4xl:size-[68px] 5xl:size-[84px]",
  header: "size-[38px] 4xl:size-[52px]",
};
const ICON_SIZES = {
  corner: "size-[22px] 4xl:size-[28px] 5xl:size-[34px]",
  header: "size-[17px] 4xl:size-[22px]",
};

/**
 * Sound of the universe: a button opening a small panel with mute and volume (0-100 %).
 * The sound starts with the visitor's first click, tap or key press; the choices are
 * remembered for the next visits.
 */
const SoundControl: React.FC<SoundControlProps> = ({ placement }) => {
  const { t } = useTranslation();
  const isMuted = useSyncExternalStore(
    cosmicSound.subscribe,
    cosmicSound.isMuted,
  );
  // Shown as muted while a YouTube documentary plays (the universe is quiet then)
  const isSilenced = useSyncExternalStore(
    cosmicSound.subscribe,
    cosmicSound.isSilenced,
  );
  const volume = useSyncExternalStore(
    cosmicSound.subscribe,
    cosmicSound.getVolume,
  );
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    const unlock = (): void => {
      cosmicSound.unlock();
      GESTURES.forEach((name) => window.removeEventListener(name, unlock));
    };
    GESTURES.forEach((name) =>
      window.addEventListener(name, unlock, { passive: true }),
    );
    return () =>
      GESTURES.forEach((name) => window.removeEventListener(name, unlock));
  }, []);

  // Closes on a click outside or on Esc
  useEffect(() => {
    if (!isOpen) return;
    const close = (event: Event): void => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !containerRef.current?.contains(event.target as Node)
      )
        setIsOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [isOpen]);

  if (!cosmicSound.supported) return null;

  const percent = Math.round(volume * 100);
  const silent = isSilenced || percent === 0;
  const Icon = silent
    ? VolumeX
    : percent < 34
      ? Volume
      : percent < 67
        ? Volume1
        : Volume2;

  const changeVolume = (value: number): void => {
    cosmicSound.setVolume(value / 100);
    // Moving the slider up is a clear wish to hear the universe
    if (value > 0 && isMuted) cosmicSound.setMuted(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={t("sound.settings")}
        title={t("sound.settings")}
        className={`flex items-center justify-center rounded-full border text-slate-200 transition-colors duration-300 cursor-pointer hover:border-violet-400/70 hover:text-violet-300 ${
          placement === "corner"
            ? "border-white/15 bg-slate-950/60 backdrop-blur-md shadow-[0_10px_30px_-12px_rgba(2,3,15,0.9)]"
            : "border-white/12 bg-white/5"
        } ${BUTTON_SIZES[placement]}`}
      >
        <Icon aria-hidden="true" className={ICON_SIZES[placement]} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={panelId}
            role="dialog"
            aria-label={t("sound.settings")}
            initial={
              placement === "corner"
                ? { opacity: 0, x: -8 }
                : { opacity: 0, y: -8 }
            }
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={
              placement === "corner"
                ? { opacity: 0, x: -8 }
                : { opacity: 0, y: -8 }
            }
            transition={{ duration: 0.2 }}
            // Vertical column: level on top, slider, mute at the bottom (smaller on phones)
            className={`absolute z-[80] flex flex-col items-center gap-[10px] 4xl:gap-[14px] w-[54px] sm-md:w-[60px] 4xl:w-[78px] rounded-[16px] border border-white/10 bg-slate-950/95 px-[6px] py-[12px] 4xl:py-[16px] backdrop-blur-md ${
              placement === "corner"
                ? "left-[calc(100%+12px)] bottom-0"
                : "right-[-8px] top-[calc(100%+10px)]"
            }`}
          >
            <span className="font-manrope-semibold text-[11px] sm-md:text-[12px] 4xl:text-[16px] tabular-nums text-slate-300">
              {isMuted ? 0 : percent}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={isMuted ? 0 : percent}
              onChange={(event) => changeVolume(Number(event.target.value))}
              aria-label={t("sound.volume")}
              aria-orientation="vertical"
              aria-valuetext={`${isMuted ? 0 : percent}%`}
              className="volume-slider h-[104px] sm-md:h-[132px] 4xl:h-[180px] cursor-pointer"
              style={
                {
                  "--volume": `${isMuted ? 0 : percent}%`,
                } as React.CSSProperties
              }
            />
            <button
              type="button"
              onClick={() => cosmicSound.setMuted(!isMuted)}
              aria-pressed={isMuted}
              aria-label={isMuted ? t("sound.unmute") : t("sound.mute")}
              title={isMuted ? t("sound.unmute") : t("sound.mute")}
              className="flex shrink-0 items-center justify-center size-[32px] sm-md:size-[36px] 4xl:size-[46px] rounded-full border border-white/12 bg-white/5 text-slate-200 transition-colors hover:border-violet-400/70 hover:text-violet-300 cursor-pointer"
            >
              {silent ? (
                <VolumeX
                  aria-hidden="true"
                  className="size-[15px] sm-md:size-[16px] 4xl:size-[20px]"
                />
              ) : (
                <Volume2
                  aria-hidden="true"
                  className="size-[15px] sm-md:size-[16px] 4xl:size-[20px]"
                />
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SoundControl;
