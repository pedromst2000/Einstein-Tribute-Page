import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown } from "lucide-react";
import { DE, ES, FR, GB, IT, PT } from "country-flag-icons/react/3x2";
import { LANGUAGES, changeLanguage, type LanguageCode } from "../../../i18n";

const FLAGS: Record<
  LanguageCode,
  React.ComponentType<{ className?: string }>
> = {
  en: GB,
  es: ES,
  pt: PT,
  fr: FR,
  de: DE,
  it: IT,
};

type LanguageSelectorProps = {
  /** Home: change the URL (/en → /pt). 404: only switch the language in place */
  syncUrl?: boolean;
};

/**
 * Language dropdown with flags (EN · ES · PT · FR · DE · IT).
 * Closes on outside click and Escape.
 */
const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  syncUrl = true,
}) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const current = (i18n.resolvedLanguage ?? "en") as LanguageCode;
  const CurrentFlag = FLAGS[current];

  useEffect(() => {
    if (!isOpen) return;

    const handleClick = (event: MouseEvent): void => {
      if (!containerRef.current?.contains(event.target as Node))
        setIsOpen(false);
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [isOpen]);

  const selectLanguage = (code: LanguageCode): void => {
    setIsOpen(false);
    if (syncUrl) navigate(`/${code}`, { preventScrollReset: true });
    else changeLanguage(code);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        // The accessible name contains the visible text ("EN"), as WCAG 2.5.3 requires
        aria-label={`${t("nav.language")}: ${current.toUpperCase()}`}
        className="flex items-center gap-[8px] h-[38px] 4xl:h-[52px] pl-[10px] pr-[12px] 4xl:px-[16px] rounded-full border border-white/12 bg-white/5 font-manrope-semibold text-[13px] 4xl:text-[18px] uppercase tracking-[0.06em] text-white transition-colors hover:border-amber-400/60 cursor-pointer"
      >
        <CurrentFlag className="w-[20px] 4xl:w-[28px] rounded-[3px] shadow-[0_0_0_1px_rgba(255,255,255,0.15)]" />
        {current}
        <ChevronDown
          aria-hidden="true"
          className={`size-[14px] 4xl:size-[20px] text-amber-400 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.ul
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="absolute right-0 top-[calc(100%+10px)] min-w-[190px] 4xl:min-w-[250px] origin-top-right rounded-[16px] border border-white/10 bg-slate-950/95 p-[6px] shadow-[0_20px_40px_-14px_rgba(59,130,246,0.45)]"
          >
            {LANGUAGES.map((language) => {
              const isActive = language.code === current;
              const Flag = FLAGS[language.code];
              return (
                <li key={language.code}>
                  <button
                    type="button"
                    lang={language.code}
                    aria-current={isActive}
                    onClick={() => selectLanguage(language.code)}
                    className={`flex w-full items-center gap-[12px] rounded-[10px] px-[12px] py-[9px] 4xl:py-[12px] font-manrope-medium text-[14px] 4xl:text-[19px] transition-colors cursor-pointer ${
                      isActive
                        ? "bg-amber-500/12 text-amber-300"
                        : "text-slate-300 hover:bg-amber-500/10 hover:text-amber-300"
                    }`}
                  >
                    <Flag className="w-[22px] 4xl:w-[30px] rounded-[3px] shadow-[0_0_0_1px_rgba(255,255,255,0.15)]" />
                    <span className="flex-1 text-left">{language.label}</span>
                    {isActive && (
                      <Check
                        aria-hidden="true"
                        className="size-[16px] text-amber-400"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LanguageSelector;
