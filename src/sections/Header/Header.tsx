import React, { useEffect, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "motion/react";
import { useTranslation } from "react-i18next";
import { Menu, X } from "lucide-react";
import LanguageSelector from "./components/LanguageSelector";
import InstallButton from "./components/InstallButton";
import SoundControl from "../../components/SoundControl";
import LandscapeToggle from "../../components/LandscapeToggle";
import { handleSectionLink } from "../../utils/scrollToSection";
import { FRAME, FRAME_PADDING, PAGE_GUTTER } from "../../utils/layout";

/** Sections reachable from the navigation (ids set in pages/Home) */
const NAV_SECTIONS = [
  "home",
  "bio",
  "timeline",
  "papers",
  "documentaries",
  "epilogue",
] as const;

type SectionId = (typeof NAV_SECTIONS)[number];

const Header: React.FC = () => {
  const { t } = useTranslation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("home");

  // Becomes a floating glass bar once the page is scrolled
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (value) => setIsScrolled(value > 40));

  // Highlight the section currently in the middle of the viewport
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting)
            setActiveSection(entry.target.id as SectionId);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );

    for (const id of NAV_SECTIONS) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  const links = NAV_SECTIONS.map((id) => ({ id, label: t(`nav.${id}`) }));
  const isFloating = isScrolled || isMenuOpen;

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 pt-[24px] sm-md:pt-[30px] 4xl:pt-[42px] 5xl:pt-[56px] ${PAGE_GUTTER}`}
    >
      <div
        className={`${FRAME} transition-[background-color,box-shadow,border-color,border-radius] duration-500 ${
          isFloating
            ? "header-glass rounded-[22px] lg:rounded-full shadow-[0_18px_40px_-20px_rgba(2,3,15,0.9)]"
            : "border border-transparent"
        }`}
      >
        <div
          className={`flex items-center justify-between h-[56px] sm-md:h-[60px] 4xl:h-[84px] 5xl:h-[104px] ${FRAME_PADDING}`}
        >
          {/* Brand: name only */}
          <a
            href="#home"
            onClick={handleSectionLink(
              "home",
              isMenuOpen ? () => setIsMenuOpen(false) : undefined,
            )}
            className="display-main-gradient font-clash-display-semibold text-[18px] 4xl:text-[26px] 5xl:text-[32px] tracking-[0.06em] uppercase"
          >
            Einstein
          </a>

          {/* Desktop navigation */}
          <nav aria-label={t("nav.mainNavigation")} className="hidden lg:block">
            <ul className="flex items-center gap-[2px] 4xl:gap-[8px]">
              {links.map(({ id, label }) => {
                const isActive = id === activeSection;
                return (
                  <li key={id} className="relative">
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 32,
                        }}
                        className="nav-active-pill absolute inset-0 rounded-full"
                      />
                    )}
                    <a
                      href={`#${id}`}
                      onClick={handleSectionLink(id)}
                      aria-current={isActive ? "location" : undefined}
                      className={`relative block px-[16px] 4xl:px-[22px] py-[8px] 4xl:py-[12px] rounded-full font-manrope-medium text-[14px] 4xl:text-[19px] 5xl:text-[24px] tracking-[0.02em] transition-colors duration-300 ${
                        isActive
                          ? "text-white"
                          : "text-slate-300 hover:text-amber-300"
                      }`}
                    >
                      {label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-[8px] sm-md:gap-[10px]">
            {/* Phones / tablets: sound here, "install" and the universe view in the menu;
                ≥ 1024px: the universe controls sit in the bottom-right corner */}
            <div className="hidden lg:block">
              <InstallButton />
            </div>
            <div className="lg:hidden">
              <SoundControl placement="header" />
            </div>
            <LanguageSelector />
            <button
              type="button"
              onClick={() => setIsMenuOpen((open) => !open)}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-menu"
              aria-label={isMenuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              className="lg:hidden flex items-center justify-center size-[38px] rounded-full border border-white/12 bg-white/5 text-white cursor-pointer"
            >
              {isMenuOpen ? (
                <X aria-hidden="true" className="size-[18px]" />
              ) : (
                <Menu aria-hidden="true" className="size-[18px]" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.nav
              id="mobile-menu"
              aria-label={t("nav.mainNavigation")}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="lg:hidden overflow-hidden"
            >
              <ul className="flex flex-col px-[14px] pb-[12px]">
                {links.map(({ id, label }, index) => (
                  <motion.li
                    key={id}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 * index }}
                  >
                    <a
                      href={`#${id}`}
                      onClick={handleSectionLink(id, () =>
                        setIsMenuOpen(false),
                      )}
                      aria-current={
                        id === activeSection ? "location" : undefined
                      }
                      className={`flex items-center gap-[12px] py-[13px] font-manrope-medium text-[16px] border-t border-white/6 ${
                        id === activeSection ? "text-white" : "text-slate-300"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-[7px] rounded-full ${
                          id === activeSection
                            ? "bg-amber-400 shadow-[0_0_8px_2px_rgba(250,186,79,0.6)]"
                            : "bg-white/20"
                        }`}
                      />
                      {label}
                    </a>
                  </motion.li>
                ))}
                <li>
                  <LandscapeToggle
                    placement="menu"
                    onEnter={() => setIsMenuOpen(false)}
                  />
                </li>
                <InstallButton variant="menu" />
              </ul>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};

export default Header;
