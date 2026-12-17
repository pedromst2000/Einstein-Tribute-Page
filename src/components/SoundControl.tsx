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
 * The choices are remembered for the next visits (the sound itself starts with the app,
 * see useSoundUnlock).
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

  const isCorner = placement === "corner";
  const shown = isMuted ? 0 : percent;

  // Panel content: the level (a button that mutes / unmutes) and the vertical slider.
  // No speaker icon inside: the button that opened the panel already is one.
  const controls = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, delay: 0.08 }}
      className={`flex flex-col items-center ${
        isCorner
          ? "gap-[12px] 4xl:gap-[16px] pt-[14px] pb-[6px] 4xl:pt-[20px]"
          : "flex-col-reverse gap-[9px] 4xl:gap-[14px] pt-[6px] pb-[12px] 4xl:pb-[16px]"
      }`}
    >
      <button
        type="button"
        onClick={() => {
          cosmicSound.setMuted(!isMuted);
          cosmicSound.play("toggleOn");
        }}
        aria-pressed={isMuted}
        aria-label={isMuted ? t("sound.unmute") : t("sound.mute")}
        title={isMuted ? t("sound.unmute") : t("sound.mute")}
        className={`rounded-full px-[6px] py-[2px] font-manrope-semibold tabular-nums transition-colors hover:text-amber-300 cursor-pointer ${
          silent ? "text-slate-500" : "text-slate-200"
        } ${isCorner ? "text-[12px] 4xl:text-[16px]" : "text-[11px] 4xl:text-[14px]"}`}
      >
        {shown}%
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={shown}
        onChange={(event) => changeVolume(Number(event.target.value))}
        aria-label={t("sound.volume")}
        aria-orientation="vertical"
        aria-valuetext={`${shown}%`}
        className={`volume-slider cursor-pointer ${
          isCorner
            ? "h-[120px] 4xl:h-[170px] 5xl:h-[200px]"
            : "h-[96px] sm-md:h-[112px] 4xl:h-[150px]"
        }`}
        style={{ "--volume": `${shown}%` } as React.CSSProperties}
      />
    </motion.div>
  );

  const button = (
    <button
      type="button"
      onClick={() => {
        cosmicSound.play(isOpen ? "close" : "click");
        setIsOpen((open) => !open);
      }}
      aria-expanded={isOpen}
      aria-controls={panelId}
      aria-label={t("sound.settings")}
      title={t("sound.settings")}
      className={`relative z-[2] flex shrink-0 items-center justify-center rounded-full transition-colors duration-300 cursor-pointer ${
        placement === "corner"
          ? `hover:text-amber-300 ${isOpen ? "text-amber-300" : "text-slate-200"}`
          : isOpen
            ? "text-amber-300"
            : "text-slate-200 hover:text-amber-300"
      } ${BUTTON_SIZES[placement]}`}
    >
      <Icon aria-hidden="true" className={ICON_SIZES[placement]} />
    </button>
  );

  if (isCorner) {
    // Corner (laptops / desktops): the button itself grows upwards into a pill holding
    // the controls. It is part of the column, so the other controls above it glide up
    // to make room, and glide back when it closes
    return (
      <div
        ref={containerRef}
        className={`cosmos-control cosmos-control-amber flex w-full flex-col items-center overflow-hidden rounded-full backdrop-blur-md ${
          isOpen ? "is-active" : ""
        }`}
      >
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="panel"
              id={panelId}
              role="group"
              aria-label={t("sound.settings")}
              initial={{ height: 0 }}
              animate={{ height: "auto" }}
              exit={{ height: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="w-full overflow-hidden"
            >
              {controls}
            </motion.div>
          )}
        </AnimatePresence>
        {button}
      </div>
    );
  }

  // Header (phones / tablets): the pill grows downwards from the button, over the page
  return (
    <div ref={containerRef} className="relative">
      <div
        className={`relative z-[2] rounded-full border transition-colors duration-300 ${
          isOpen
            ? "border-transparent"
            : "border-white/12 bg-white/5 hover:border-amber-400/70"
        }`}
      >
        {button}
      </div>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={panelId}
            role="group"
            aria-label={t("sound.settings")}
            initial={{ height: "100%", opacity: 0.6 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: "100%", opacity: 0 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 right-0 top-0 z-[1] overflow-hidden rounded-full border border-amber-400/30 bg-slate-950/95 pt-[38px] 4xl:pt-[52px] backdrop-blur-md shadow-[0_18px_40px_-14px_rgba(245,158,11,0.35)]"
          >
            {controls}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SoundControl;
