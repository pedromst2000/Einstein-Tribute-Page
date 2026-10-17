import React, {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  Check,
  Gauge,
  LayoutPanelTop,
  Monitor,
  Orbit,
  RotateCcw,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  DEFAULT_SETTINGS,
  PRESET_OPTIONS,
  autoPreset,
  estimateLoad,
  quality,
  resolveOptions,
  type EffectsLevel,
  type FpsCap,
  type Level,
  type MotionLevel,
  type QualityOptions,
  type QualityPreset,
  type QualitySettings,
} from "../utils/cosmos/quality";
import { cosmicSound } from "../utils/cosmos/sound";
import { fpsColor, useFps } from "../hooks/useFps";

const PRESETS: Exclude<QualityPreset, "custom">[] = [
  "auto",
  "high",
  "balanced",
  "low",
];

/** How much each option costs to render (shown next to it, like a game's settings) */
type Impact = "high" | "medium" | "low";
const IMPACT_STYLES: Record<Impact, string> = {
  high: "border-rose-400/30 bg-rose-400/10 text-rose-300",
  medium: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  low: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
};
const IMPACT_BARS: Record<Impact, number> = { high: 3, medium: 2, low: 1 };

type GraphicsSettingsProps = {
  /** "corner": large button in the bottom-left corner; "compact": smaller (phones) */
  placement: "corner" | "compact";
};

/** "Performance impact" pill: three bars, filled by how costly the option is */
const ImpactBadge: React.FC<{ impact: Impact }> = ({ impact }) => {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-[6px] rounded-full border px-[8px] py-[2px] font-manrope-semibold text-[10px] 4xl:text-[13px] uppercase tracking-[0.08em] ${IMPACT_STYLES[impact]}`}
      title={t("graphics.impact.label")}
    >
      <span aria-hidden="true" className="flex items-end gap-[2px]">
        {[1, 2, 3].map((bar) => (
          <span
            key={bar}
            className={`w-[3px] rounded-full bg-current ${
              bar <= IMPACT_BARS[impact] ? "" : "opacity-25"
            }`}
            style={{ height: `${3 + bar * 2}px` }}
          />
        ))}
      </span>
      <span className="sr-only">{t("graphics.impact.label")}: </span>
      {t(`graphics.impact.${impact}`)}
    </span>
  );
};

/** Name, impact and description of a setting */
const SettingLabel: React.FC<{
  id?: string;
  name: string;
  description: string;
  impact?: Impact;
  htmlFor?: string;
}> = ({ id, name, description, impact, htmlFor }) => {
  const Name = htmlFor ? "label" : "p";
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-[8px]">
        <Name
          id={id}
          htmlFor={htmlFor}
          className="font-manrope-semibold text-[14px] 4xl:text-[18px] text-slate-100"
        >
          {name}
        </Name>
        {impact && <ImpactBadge impact={impact} />}
      </div>
      <p className="mt-[3px] font-manrope-regular text-[12px] leading-[18px] 4xl:text-[15px] 4xl:leading-[22px] text-slate-400">
        {description}
      </p>
    </div>
  );
};

/** On / off switch with its label and description */
const Toggle: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  name: string;
  description: string;
  impact?: Impact;
}> = ({ checked, onChange, name, description, impact }) => {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-[16px] py-[12px]">
      <SettingLabel
        htmlFor={id}
        name={name}
        description={description}
        impact={impact}
      />
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => {
          cosmicSound.play(checked ? "toggleOff" : "toggleOn");
          onChange(!checked);
        }}
        className={`relative mt-[2px] h-[24px] w-[42px] shrink-0 rounded-full border transition-colors duration-300 cursor-pointer ${
          checked
            ? "border-violet-400/70 bg-violet-500/40"
            : "border-white/15 bg-white/5"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-[3px] size-[16px] rounded-full bg-white shadow transition-[left] duration-300 ${
            checked ? "left-[21px]" : "left-[3px]"
          }`}
        />
      </button>
    </div>
  );
};

/** A setting with a few levels, as a segmented control */
function Segmented<T extends string | number>({
  name,
  description,
  impact,
  value,
  options,
  onChange,
}: {
  name: string;
  description: string;
  impact?: Impact;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const labelId = useId();
  return (
    <div className="py-[12px]">
      <SettingLabel
        id={labelId}
        name={name}
        description={description}
        impact={impact}
      />
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="mt-[10px] grid gap-[4px] rounded-full border border-white/10 bg-white/[0.03] p-[4px]"
        style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                if (!selected) cosmicSound.play("select");
                onChange(option.value);
              }}
              className={`h-[34px] 4xl:h-[44px] rounded-full px-[8px] font-manrope-semibold text-[12px] 4xl:text-[15px] transition-colors duration-300 cursor-pointer ${
                selected
                  ? "bg-violet-500/30 text-white shadow-[inset_0_0_0_1px_rgba(167,139,250,0.6)]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A titled group of settings (display, universe, interface) */
const Section: React.FC<{
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, children }) => (
  <section className="mt-[18px]">
    <h3 className="flex items-center gap-[8px] font-manrope-semibold text-[11px] 4xl:text-[14px] uppercase tracking-[0.16em] text-violet-300">
      <Icon aria-hidden="true" className="size-[14px] 4xl:size-[18px]" />
      {title}
    </h3>
    <div className="mt-[6px] divide-y divide-white/6 rounded-[16px] border border-white/8 bg-white/[0.02] px-[14px] 4xl:px-[18px]">
      {children}
    </div>
  </section>
);

/**
 * Estimated load of the draft, like the memory bar of a game's video settings: how heavy
 * the chosen options are to render, from light to heavy (the high preset = 100 %)
 */
const LoadMeter: React.FC<{ load: number }> = ({ load }) => {
  const { t } = useTranslation();
  const level = load >= 0.75 ? "heavy" : load >= 0.4 ? "medium" : "light";
  const percent = Math.round(load * 100);
  return (
    <div className="flex-1 min-w-[180px]">
      <div className="flex items-center justify-between gap-[8px] font-manrope-medium text-[11px] 4xl:text-[14px] text-slate-400">
        <span>{t("graphics.load.label")}</span>
        <span className="font-manrope-semibold text-slate-200">
          {t(`graphics.load.${level}`)} · {percent}%
        </span>
      </div>
      <div
        role="meter"
        aria-label={t("graphics.load.label")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${t(`graphics.load.${level}`)} (${percent}%)`}
        className="mt-[6px] h-[8px] overflow-hidden rounded-full border border-white/10 bg-slate-900"
      >
        <span
          className="block h-full rounded-full bg-linear-to-r from-emerald-400 via-amber-400 to-rose-400 transition-[width] duration-500"
          style={{
            width: `${Math.max(4, percent)}%`,
            backgroundSize: `${(100 / Math.max(0.04, load)).toFixed(0)}% 100%`,
          }}
        />
      </div>
    </div>
  );
};

/**
 * Graphics settings, like the video options of a game: a preset (automatic, high,
 * balanced, low) sets every option; each option can then be tuned on its own, grouped by
 * what it changes (display, universe, interface) and marked with its cost. The live frame
 * rate and an estimated load show the effect of the choices. "Apply" saves them,
 * "Cancel" (or Esc) leaves them untouched, "Restore defaults" goes back to automatic.
 */
const GraphicsSettings: React.FC<GraphicsSettingsProps> = ({ placement }) => {
  const { t } = useTranslation();
  const saved = useSyncExternalStore(quality.subscribe, quality.get);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<QualitySettings>(saved);
  const [notice, setNotice] = useState<"saved" | "restored" | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const fps = useFps(isOpen);

  const open = (): void => {
    cosmicSound.play("open");
    setDraft(saved);
    setNotice(null);
    setIsOpen(true);
  };
  const close = (withSound = true): void => {
    if (withSound) cosmicSound.play("close");
    setIsOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  // Esc closes; Tab stays inside the dialog
  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.focus({ preventScroll: true });
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        "button, [href], input, [tabindex]:not([tabindex='-1'])",
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [isOpen]);

  /** A preset sets every option (automatic: the options of the detected level) */
  const choosePreset = (preset: Exclude<QualityPreset, "custom">): void => {
    if (preset !== draft.preset) cosmicSound.play("select");
    const level: Level = preset === "auto" ? autoPreset() : preset;
    setNotice(null);
    setDraft({ ...draft, preset, ...PRESET_OPTIONS[level] });
  };
  /** Changing one option makes the settings "custom" */
  const setOption = <K extends keyof QualityOptions>(
    key: K,
    value: QualityOptions[K],
  ): void => {
    setNotice(null);
    setDraft({ ...draft, preset: "custom", [key]: value });
  };

  const apply = (): void => {
    cosmicSound.play("save");
    quality.save(draft);
    setNotice("saved");
    window.setTimeout(() => close(false), 650);
  };
  const reset = (): void => {
    cosmicSound.play("select");
    setDraft(DEFAULT_SETTINGS);
    quality.reset();
    setNotice("restored");
  };

  const isCorner = placement === "corner";
  const detected = autoPreset();
  const detectedName = t(`graphics.presets.${detected}.name`);
  const hasChanges = JSON.stringify(draft) !== JSON.stringify(saved);
  const levelsOf = <T extends string>(
    key: "universe" | "resolution" | "effects" | "motion",
    values: T[],
  ): { value: T; label: string }[] =>
    values.map((value) => ({
      value,
      label: t(`graphics.${key}.levels.${value}`),
    }));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={t("graphics.open")}
        title={t("graphics.open")}
        className={`cosmos-control cosmos-control-violet flex items-center justify-center rounded-full backdrop-blur-md transition-colors duration-300 cursor-pointer hover:text-violet-300 ${isOpen ? "is-active text-violet-300" : "text-slate-200"} ${
          isCorner
            ? "size-[52px] 4xl:size-[68px] 5xl:size-[84px]"
            : "size-[42px]"
        }`}
      >
        <Gauge
          aria-hidden="true"
          className={
            isCorner
              ? "size-[22px] 4xl:size-[28px] 5xl:size-[34px]"
              : "size-[19px]"
          }
        />
      </button>

      {createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="graphics-settings"
              className="fixed inset-0 z-[120] flex items-end sm-md:items-center justify-center p-[12px] sm-md:p-[24px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              {/* Backdrop: a click outside closes */}
              <div
                aria-hidden="true"
                onClick={() => close()}
                className="absolute inset-0 bg-slate-950/70"
              />
              <motion.div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                initial={{ opacity: 0, y: 28, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.98 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex w-full max-w-[620px] 4xl:max-w-[800px] max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-[22px] border border-violet-400/20 bg-slate-950/95 shadow-[0_30px_80px_-30px_rgba(139,92,246,0.45)] outline-none"
              >
                <span
                  aria-hidden="true"
                  className="cosmic-line-horizontal absolute left-0 top-0 h-[2px] w-full"
                />
                <div className="overflow-y-auto p-[20px] sm-md:p-[28px] 4xl:p-[36px]">
                  {/* Title */}
                  <div className="flex items-start justify-between gap-[16px]">
                    <div className="flex items-start gap-[12px]">
                      <span
                        aria-hidden="true"
                        className="card-icon-violet flex shrink-0 items-center justify-center size-[40px] 4xl:size-[52px] rounded-[12px] text-violet-300"
                      >
                        <Gauge className="size-[20px] 4xl:size-[26px]" />
                      </span>
                      <div>
                        <h2
                          id={titleId}
                          className="font-neue-montreal-bold text-[22px] leading-[28px] 4xl:text-[30px] 4xl:leading-[38px] text-white"
                        >
                          {t("graphics.title")}
                        </h2>
                        <p className="mt-[4px] font-manrope-regular text-[13px] leading-[20px] 4xl:text-[17px] 4xl:leading-[26px] text-slate-400">
                          {t("graphics.intro")}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => close()}
                      aria-label={t("graphics.close")}
                      className="flex shrink-0 items-center justify-center size-[36px] rounded-full border border-white/12 bg-white/5 text-slate-300 transition-colors hover:border-violet-400/70 hover:text-violet-300 cursor-pointer"
                    >
                      <X aria-hidden="true" className="size-[16px]" />
                    </button>
                  </div>

                  {/* Live readout: frame rate, detected device, estimated load */}
                  <div className="mt-[18px] flex flex-wrap items-center gap-x-[18px] gap-y-[12px] rounded-[16px] border border-white/8 bg-white/[0.02] p-[12px] 4xl:p-[16px]">
                    <div className="font-manrope-medium text-[11px] 4xl:text-[14px] text-slate-400">
                      {t("graphics.live")}
                      <p
                        aria-live="off"
                        className="font-manrope-semibold text-[18px] 4xl:text-[24px] tabular-nums text-slate-200"
                      >
                        <span className={fps ? fpsColor(fps) : ""}>
                          {fps || "–"}
                        </span>{" "}
                        <span className="text-[11px] 4xl:text-[14px] text-slate-500">
                          FPS
                        </span>
                      </p>
                    </div>
                    <div className="font-manrope-medium text-[11px] 4xl:text-[14px] text-slate-400">
                      {t("graphics.device")}
                      <p className="font-manrope-semibold text-[14px] 4xl:text-[18px] leading-[27px] 4xl:leading-[36px] text-slate-200">
                        {detectedName}
                      </p>
                    </div>
                    <LoadMeter load={estimateLoad(resolveOptions(draft))} />
                  </div>

                  {/* Presets */}
                  <fieldset className="mt-[18px]">
                    <legend className="flex w-full items-center justify-between font-manrope-semibold text-[11px] 4xl:text-[14px] uppercase tracking-[0.16em] text-violet-300">
                      {t("graphics.preset")}
                      {draft.preset === "custom" && (
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-[8px] py-[2px] normal-case tracking-normal text-amber-300">
                          {t("graphics.custom")}
                        </span>
                      )}
                    </legend>
                    <div
                      role="radiogroup"
                      aria-label={t("graphics.preset")}
                      className="mt-[10px] grid grid-cols-2 sm-md:grid-cols-4 gap-[8px]"
                    >
                      {PRESETS.map((preset) => {
                        const selected = draft.preset === preset;
                        const load = estimateLoad(
                          PRESET_OPTIONS[preset === "auto" ? detected : preset],
                        );
                        return (
                          <button
                            key={preset}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => choosePreset(preset)}
                            className={`relative flex flex-col rounded-[14px] border p-[12px] text-left transition-colors duration-300 cursor-pointer ${
                              selected
                                ? "border-violet-400/70 bg-violet-500/10 shadow-[0_0_24px_-10px_rgba(139,92,246,0.8)]"
                                : "border-white/10 bg-white/[0.03] hover:border-white/25"
                            }`}
                          >
                            <span className="flex items-center justify-between gap-[6px] font-manrope-semibold text-[14px] 4xl:text-[18px] text-slate-100">
                              {t(`graphics.presets.${preset}.name`)}
                              {selected && (
                                <Check
                                  aria-hidden="true"
                                  className="size-[15px] text-violet-300"
                                />
                              )}
                            </span>
                            <span className="mt-[4px] block font-manrope-regular text-[11.5px] leading-[17px] 4xl:text-[14px] 4xl:leading-[21px] text-slate-400">
                              {t(`graphics.presets.${preset}.description`, {
                                detected: detectedName,
                              })}
                            </span>
                            <span
                              aria-hidden="true"
                              className="mt-auto pt-[10px] block h-[14px]"
                            >
                              <span className="block h-[4px] overflow-hidden rounded-full bg-white/8">
                                <span
                                  className="block h-full rounded-full bg-linear-to-r from-violet-500 via-blue-400 to-amber-400"
                                  style={{ width: `${load * 100}%` }}
                                />
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <Section
                    icon={Monitor}
                    title={t("graphics.sections.display")}
                  >
                    <Segmented<Level>
                      name={t("graphics.resolution.name")}
                      description={t("graphics.resolution.description")}
                      impact="high"
                      value={draft.resolution}
                      options={levelsOf<Level>("resolution", [
                        "high",
                        "balanced",
                        "low",
                      ])}
                      onChange={(value) => setOption("resolution", value)}
                    />
                    <Segmented<FpsCap>
                      name={t("graphics.fpsCap.name")}
                      description={t("graphics.fpsCap.description")}
                      impact="medium"
                      value={draft.fps}
                      options={[
                        { value: 0, label: t("graphics.fpsCap.unlimited") },
                        { value: 60, label: "60" },
                        { value: 30, label: "30" },
                      ]}
                      onChange={(value) => setOption("fps", value)}
                    />
                  </Section>

                  <Section icon={Orbit} title={t("graphics.sections.universe")}>
                    <Segmented<Level>
                      name={t("graphics.universe.name")}
                      description={t("graphics.universe.description")}
                      impact="high"
                      value={draft.universe}
                      options={levelsOf<Level>("universe", [
                        "high",
                        "balanced",
                        "low",
                      ])}
                      onChange={(value) => setOption("universe", value)}
                    />
                    <Segmented<EffectsLevel>
                      name={t("graphics.effects.name")}
                      description={t("graphics.effects.description")}
                      impact="medium"
                      value={draft.effects}
                      options={levelsOf<EffectsLevel>("effects", [
                        "full",
                        "reduced",
                        "off",
                      ])}
                      onChange={(value) => setOption("effects", value)}
                    />
                  </Section>

                  <Section
                    icon={LayoutPanelTop}
                    title={t("graphics.sections.interface")}
                  >
                    <Segmented<MotionLevel>
                      name={t("graphics.motion.name")}
                      description={t("graphics.motion.description")}
                      impact="low"
                      value={draft.motion}
                      options={levelsOf<MotionLevel>("motion", [
                        "full",
                        "reduced",
                        "off",
                      ])}
                      onChange={(value) => setOption("motion", value)}
                    />
                    <Toggle
                      checked={draft.glass}
                      onChange={(glass) => setOption("glass", glass)}
                      name={t("graphics.glass.name")}
                      description={t("graphics.glass.description")}
                      impact="medium"
                    />
                    <Toggle
                      checked={draft.showFps}
                      onChange={(showFps) => {
                        setNotice(null);
                        setDraft({ ...draft, showFps });
                      }}
                      name={t("graphics.counter.name")}
                      description={t("graphics.counter.description")}
                    />
                  </Section>
                </div>

                {/* Actions (always visible) */}
                <div className="grid grid-cols-2 sm-md:flex sm-md:items-center gap-[10px] border-t border-white/8 bg-slate-950/95 px-[16px] py-[12px] sm-md:px-[28px] sm-md:py-[14px] 4xl:px-[36px] 4xl:py-[18px]">
                  <button
                    type="button"
                    onClick={reset}
                    className="order-3 col-span-2 sm-md:order-none flex items-center justify-center gap-[8px] h-[40px] sm-md:h-[42px] 4xl:h-[54px] rounded-full border border-white/15 bg-white/5 px-[16px] font-manrope-semibold text-[13px] 4xl:text-[17px] text-slate-200 transition-colors duration-300 hover:border-violet-400/70 hover:text-violet-300 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw aria-hidden="true" className="size-[15px]" />
                    {t("graphics.reset")}
                  </button>
                  <span
                    role="status"
                    className={`order-first col-span-2 sm-md:order-none sm-md:mr-auto min-h-[18px] text-center sm-md:text-left font-manrope-medium text-[12px] 4xl:text-[15px] ${
                      notice ? "text-emerald-300" : "text-amber-300"
                    }`}
                  >
                    {notice
                      ? t(`graphics.${notice}`)
                      : hasChanges
                        ? t("graphics.unsaved")
                        : ""}
                  </span>
                  <div className="col-span-2 grid grid-cols-2 sm-md:flex gap-[10px]">
                    <button
                      type="button"
                      onClick={() => close()}
                      className="flex flex-1 items-center justify-center h-[42px] 4xl:h-[54px] rounded-full border border-white/15 bg-white/5 px-[18px] font-manrope-semibold text-[13px] 4xl:text-[17px] text-slate-300 transition-colors duration-300 hover:text-white cursor-pointer"
                    >
                      {t("graphics.cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={apply}
                      className="flex flex-1 items-center justify-center gap-[8px] h-[42px] 4xl:h-[54px] rounded-full border border-amber-500/50 bg-amber-500/15 px-[20px] font-manrope-semibold text-[13px] 4xl:text-[17px] text-amber-300 transition-colors duration-300 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Check aria-hidden="true" className="size-[15px]" />
                      {t("graphics.save")}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
};

export default GraphicsSettings;
