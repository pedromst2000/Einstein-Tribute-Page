import React from "react";
import { useTranslation } from "react-i18next";
import type { IconType } from "react-icons";
import { FaGithub, FaLinkedin, FaWikipediaW } from "react-icons/fa";
import { FRAME, PAGE_GUTTER } from "../../utils/layout";

const SOCIAL_LINKS: { name: string; href: string; icon: IconType }[] = [
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/pedromst2000",
    icon: FaLinkedin,
  },
  {
    name: "GitHub",
    href: "https://github.com/pedromst2000",
    icon: FaGithub,
  },
  {
    name: "Wikipedia — Albert Einstein",
    href: "https://en.wikipedia.org/wiki/Albert_Einstein",
    icon: FaWikipediaW,
  },
];

const CURRENT_YEAR: number = new Date().getFullYear();

const Footer: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer
      // Phones/tablets: the bottom padding clears the fixed corner controls (2 × 42px + 10px gap, 16px from the bottom)
      className={`relative z-10 pt-[32px] pb-[124px] lg:pb-[24px] 4xl:pt-[48px] 4xl:pb-[36px] ${PAGE_GUTTER}`}
    >
      <div
        // Laptops below 1440px: indented so the line and the copyright clear the fixed corner controls
        className={`${FRAME} flex flex-col gap-[20px] 4xl:gap-[28px] lg:pl-[64px] 2xl:pl-0`}
      >
        <div
          aria-hidden="true"
          className="cosmic-line-horizontal h-[3px] w-full rounded-[16px] opacity-50"
        />

        {/* Phones: icons above the copyright, centered · Tablets+: copyright left, icons right */}
        <div className="flex flex-col-reverse sm-md:flex-row items-center justify-between gap-[16px]">
          <p className="font-manrope-medium text-slate-300 text-[11px] leading-[16px] 2xl:text-[12px] 4xl:text-[16px] 4xl:leading-[22px] 5xl:text-[20px] 5xl:leading-[28px] tracking-[0.04em] text-center">
            © {CURRENT_YEAR} {t("footer.rights")}
          </p>

          <nav aria-label={t("footer.social")}>
            <ul className="flex items-center gap-[20px] 4xl:gap-[32px]">
              {SOCIAL_LINKS.map(({ name, href, icon: SocialIcon }) => (
                <li key={name}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${name} (${t("footer.newTab")})`}
                    title={name}
                    className="block text-slate-300 transition-[color,transform,filter] duration-300 hover:-translate-y-0.5 hover:text-white hover:drop-shadow-[0_0_8px_rgba(139,92,246,0.9)]"
                  >
                    <SocialIcon
                      aria-hidden="true"
                      className="size-[22px] 4xl:size-[30px] 5xl:size-[38px]"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
