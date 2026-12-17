import React from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  Activity,
  ArrowUpRight,
  Atom,
  Award,
  Camera,
  Satellite,
  Sun,
  Zap,
  type LucideIcon,
} from "lucide-react";
import System from "../../components/System";
import Quote from "../../components/Quote";
import Display from "../../components/Display";
import SectionTitle from "../../components/SectionTitle";
import Text from "../../components/Text";
import ScrollReveal from "../../components/ScrollReveal";
import { NOBEL_URL } from "../../data/papers";

/** Accent classes, the same as the theory exhibits (full names so Tailwind finds them) */
const ACCENTS = {
  violet: {
    icon: "text-violet-300 border-violet-400/40 bg-violet-500/10",
    line: "bg-violet-400",
    tag: "text-violet-300",
    glow: "hover:shadow-[0_24px_60px_-30px_rgba(167,139,250,0.55)] hover:border-violet-400/40",
  },
  blue: {
    icon: "text-blue-300 border-blue-400/40 bg-blue-500/10",
    line: "bg-blue-400",
    tag: "text-blue-300",
    glow: "hover:shadow-[0_24px_60px_-30px_rgba(96,165,250,0.55)] hover:border-blue-400/40",
  },
  amber: {
    icon: "text-amber-400 border-amber-500/40 bg-amber-500/10",
    line: "bg-amber-500",
    tag: "text-amber-400",
    glow: "hover:shadow-[0_24px_60px_-30px_rgba(245,158,11,0.5)] hover:border-amber-500/40",
  },
};

/** Where Einstein's ideas live today, with the accent of the timeline */
const IMPACT: {
  key: string;
  /** Where the card's facts and figures come from (English titles, as published) */
  source: { url: string; label: string; site: string };
  icon: LucideIcon;
  accent: keyof typeof ACCENTS;
}[] = [
  {
    key: "gps",
    source: {
      url: "https://www.nist.gov/atomic-clocks/a-powerful-tool-for-science/putting-einstein-test",
      label: "Putting Einstein to the Test",
      site: "NIST",
    },
    icon: Satellite,
    accent: "violet",
  },
  {
    key: "laser",
    source: {
      url: "https://educationalgames.nobelprize.org/educational/physics/laser/facts/history.html",
      label: "Laser history",
      site: "NobelPrize.org",
    },
    icon: Zap,
    accent: "blue",
  },
  {
    key: "camera",
    source: {
      url: "https://www.hamamatsu.com/content/dam/hamamatsu-photonics/sites/static/hc/resources/webinars/Introduction_to_image_sensors.pdf",
      label: "Introduction to image sensors (CCD & CMOS)",
      site: "Hamamatsu Photonics",
    },
    icon: Camera,
    accent: "amber",
  },
  {
    key: "solar",
    source: {
      url: "https://ember-energy.org/latest-insights/global-electricity-review-2025/",
      label: "Global Electricity Review 2025",
      site: "Ember",
    },
    icon: Sun,
    accent: "violet",
  },
  {
    key: "pet",
    source: {
      url: "https://www.nibib.nih.gov/science-education/science-topics/nuclear-medicine",
      label: "Nuclear medicine",
      site: "NIH · NIBIB",
    },
    icon: Activity,
    accent: "blue",
  },
  {
    key: "nuclear",
    source: {
      url: "https://www.iea.org/reports/global-energy-review-2025/electricity",
      label: "Global Energy Review 2025: Electricity",
      site: "IEA",
    },
    icon: Atom,
    accent: "amber",
  },
];

const HONOURS = ["element", "century", "year"] as const;

/**
 * Legacy - what Einstein left: the Nobel Prize, his ideas in everyday life, the honours
 * named after him, and the closing words (solar system, his quote, the tribute)
 */
const Epilogue: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center py-[60px] sm-md:py-[80px] 2xl:py-[120px] 4xl:py-[150px] 5xl:py-[180px] gap-[36px] sm-md:gap-[48px] 2xl:gap-[64px] 4xl:gap-[84px] 5xl:gap-[110px]">
      <div className="flex flex-col items-center gap-[20px] sm-md:gap-[28px] 4xl:gap-[40px]">
        <ScrollReveal>
          <SectionTitle
            whitePart={t("epilogue.titleWhite")}
            coloredPart={t("epilogue.titleColored")}
            variant="main"
            colorItalic="text-amber-500"
          />
        </ScrollReveal>
        <ScrollReveal order={1}>
          <Text
            variant="body1"
            fontWeight="light"
            color="text-white"
            className="text-center max-w-[280px] sm:max-w-[360px] sm-md:max-w-[520px] lg:max-w-[640px] 2xl:max-w-[760px] 4xl:max-w-[980px] 5xl:max-w-[1300px]"
          >
            {t("epilogue.intro")}
          </Text>
        </ScrollReveal>
      </div>

      {/* The Nobel Prize: a plaque with the official motivation (the quotation marks are
          drawn here, the same in every language) */}
      <ScrollReveal className="w-full" from={{ y: 40 }}>
        <aside
          aria-labelledby="nobel-title"
          className="relative grid w-full grid-cols-1 sm-md:grid-cols-[auto_1fr] items-center gap-[20px] sm-md:gap-[32px] 4xl:gap-[44px] overflow-hidden rounded-[24px] border border-amber-500/30 bg-[linear-gradient(120deg,rgb(245_158_11/13%),rgb(2_6_23/72%)_42%,rgb(139_92_246/12%))] p-[22px] sm-md:p-[32px] 4xl:p-[44px] 5xl:p-[60px] backdrop-blur-md"
        >
          <span
            aria-hidden="true"
            className="cosmic-line-horizontal absolute left-0 top-0 h-[2px] w-full"
          />
          {/* The prize: the amber award badge of the site, gently swaying */}
          <motion.span
            aria-hidden="true"
            className="mx-auto flex shrink-0 items-center justify-center size-[72px] 4xl:size-[96px] 5xl:size-[120px] rounded-full border border-amber-500/50 bg-amber-500/10 text-amber-400 shadow-[0_0_40px_-6px_rgba(245,158,11,0.55)]"
            animate={{ rotate: [0, -6, 6, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          >
            <Award
              className="size-[34px] 4xl:size-[44px] 5xl:size-[56px]"
              strokeWidth={1.6}
            />
          </motion.span>
          <div className="text-center sm-md:text-left">
            <p className="font-manrope-semibold text-[11px] 4xl:text-[14px] 5xl:text-[18px] uppercase tracking-[0.16em] text-amber-400">
              {t("epilogue.nobel.label")}
            </p>
            <h3
              id="nobel-title"
              className="mt-[6px] font-neue-montreal-bold text-white text-[20px] leading-[26px] 2xl:text-[24px] 2xl:leading-[32px] 4xl:text-[32px] 4xl:leading-[42px] 5xl:text-[42px] 5xl:leading-[54px]"
            >
              {t("epilogue.nobel.title")}
            </h3>
            <figure className="mt-[14px] 4xl:mt-[20px]">
              <blockquote
                cite={NOBEL_URL}
                className="border-l-2 border-amber-500/50 pl-[16px] 4xl:pl-[22px] text-left font-cormorant-garamond-italic text-slate-100 text-[18px] leading-[26px] 2xl:text-[21px] 2xl:leading-[30px] 4xl:text-[28px] 4xl:leading-[40px] 5xl:text-[36px] 5xl:leading-[52px]"
              >
                <span aria-hidden="true" className="mr-[2px] text-amber-400">
                  “
                </span>
                {t("epilogue.nobel.motivation")}
                <span aria-hidden="true" className="ml-[2px] text-amber-400">
                  ”
                </span>
              </blockquote>
              <figcaption className="mt-[8px] pl-[18px] 4xl:pl-[24px] text-left font-manrope-medium text-[11.5px] leading-[18px] 4xl:text-[14.5px] 4xl:leading-[22px] 5xl:text-[19px] 5xl:leading-[28px] text-slate-400">
                {t("epilogue.nobel.attribution")}
              </figcaption>
            </figure>
            <div className="mt-[16px] 4xl:mt-[22px] flex flex-col sm-md:flex-row sm-md:items-center gap-[12px] sm-md:gap-[18px]">
              <a
                href={NOBEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mx-auto sm-md:mx-0 flex shrink-0 items-center gap-[8px] h-[42px] 4xl:h-[56px] rounded-full border border-amber-500/50 bg-amber-500/15 px-[18px] 4xl:px-[26px] font-manrope-semibold text-[13px] 4xl:text-[17px] text-amber-300 transition-colors duration-300 hover:bg-amber-500/25"
              >
                {t("epilogue.nobel.cta")}
                <ArrowUpRight aria-hidden="true" className="size-[16px]" />
                <span className="sr-only">({t("epilogue.nobel.newTab")})</span>
              </a>
              <p className="font-manrope-regular text-[12px] leading-[18px] 4xl:text-[15px] 4xl:leading-[23px] 5xl:text-[20px] 5xl:leading-[30px] text-slate-400">
                {t("epilogue.nobel.awarded")}
              </p>
            </div>
          </div>
        </aside>
      </ScrollReveal>

      {/* Einstein in everyday life */}
      <div className="w-full">
        <ScrollReveal>
          <h3 className="mb-[16px] 2xl:mb-[24px] text-center font-manrope-semibold text-[12px] 4xl:text-[15px] 5xl:text-[20px] uppercase tracking-[0.18em] text-slate-400">
            {t("epilogue.everyday")}
          </h3>
        </ScrollReveal>
        <ul className="grid w-full grid-cols-1 sm-md:grid-cols-2 lg:grid-cols-3 gap-[12px] sm-md:gap-[16px] 4xl:gap-[24px] 5xl:gap-[32px]">
          {IMPACT.map(({ key, source, icon: Icon, accent }, index) => (
            <li key={key} className="flex">
              <ScrollReveal
                order={index % 3}
                from={{ y: 36 }}
                className="flex w-full"
              >
                {/* Same card and hover as the theory exhibits: icon, title and text stacked */}
                <div
                  className={`group relative flex w-full flex-col items-start overflow-hidden rounded-[18px] border border-white/8 bg-slate-950/55 p-[20px] 2xl:p-[24px] 4xl:p-[32px] 5xl:p-[44px] backdrop-blur-md transition-[transform,box-shadow,border-color] duration-500 hover:-translate-y-[6px] ${ACCENTS[accent].glow}`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 h-[2px] w-[56px] transition-[width] duration-700 group-hover:w-full ${ACCENTS[accent].line}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`flex shrink-0 items-center justify-center size-[52px] 4xl:size-[68px] 5xl:size-[88px] rounded-full border ${ACCENTS[accent].icon}`}
                  >
                    <Icon
                      className="size-[24px] 4xl:size-[32px] 5xl:size-[40px]"
                      strokeWidth={1.7}
                    />
                  </span>
                  <p className="mt-[14px] 4xl:mt-[20px] font-neue-montreal-bold text-white text-[17px] leading-[23px] 2xl:text-[19px] 2xl:leading-[26px] 4xl:text-[24px] 4xl:leading-[32px] 5xl:text-[32px] 5xl:leading-[42px]">
                    {t(`epilogue.impact.${key}.title`)}
                  </p>
                  <p
                    className={`mt-[2px] font-cormorant-garamond-italic text-[16px] leading-[22px] 4xl:text-[21px] 4xl:leading-[28px] 5xl:text-[28px] 5xl:leading-[36px] ${ACCENTS[accent].tag}`}
                  >
                    {t(`epilogue.impact.${key}.idea`)}
                  </p>
                  <p className="mt-[8px] mb-[14px] font-manrope-regular text-slate-400 text-[13.5px] leading-[21px] 4xl:text-[17px] 4xl:leading-[27px] 5xl:text-[22px] 5xl:leading-[34px]">
                    {t(`epilogue.impact.${key}.text`)}
                  </p>
                  {/* One verified figure, in the identity gradient */}
                  <p className="mt-auto flex w-full items-baseline gap-[8px] border-t border-white/6 pt-[12px] 4xl:pt-[16px]">
                    <span className="shrink-0 font-neue-montreal-bold text-[22px] leading-[28px] 4xl:text-[30px] 4xl:leading-[36px] 5xl:text-[40px] 5xl:leading-[48px] bg-gradient-to-r from-violet-400 via-blue-400 to-amber-400 bg-clip-text text-transparent">
                      {t(`epilogue.impact.${key}.stat`)}
                    </span>
                    <span className="font-manrope-regular text-[12px] leading-[17px] 4xl:text-[15px] 4xl:leading-[22px] 5xl:text-[20px] 5xl:leading-[28px] text-slate-400">
                      {t(`epilogue.impact.${key}.statLabel`)}
                    </span>
                  </p>
                  {/* Where it comes from */}
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-[10px] inline-flex max-w-full items-center gap-[6px] font-manrope-regular text-[11px] leading-[16px] 4xl:text-[14px] 4xl:leading-[20px] 5xl:text-[18px] 5xl:leading-[26px] text-slate-400 transition-colors duration-300 hover:text-slate-200"
                  >
                    <span className="shrink-0 uppercase tracking-[0.12em]">
                      {t("epilogue.source")}:
                    </span>
                    <span className="truncate underline decoration-white/15 underline-offset-[3px]">
                      {source.site} - {source.label}
                    </span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className={`size-[12px] 4xl:size-[16px] shrink-0 ${ACCENTS[accent].tag}`}
                    />
                    <span className="sr-only">
                      ({t("epilogue.nobel.newTab")})
                    </span>
                  </a>
                </div>
              </ScrollReveal>
            </li>
          ))}
        </ul>
      </div>

      {/* Honours that carry his name */}
      <ScrollReveal className="w-full" from={{ y: 30 }}>
        <dl className="grid w-full grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/8 rounded-[18px] border border-white/8 bg-slate-950/40 backdrop-blur-md">
          {HONOURS.map((key) => (
            <div
              key={key}
              className="flex flex-col items-center gap-[4px] px-[16px] py-[18px] 4xl:py-[28px] text-center"
            >
              <dt className="order-2 font-manrope-regular text-[12px] leading-[18px] 4xl:text-[15px] 4xl:leading-[23px] 5xl:text-[20px] 5xl:leading-[30px] text-slate-400 max-w-[240px] 4xl:max-w-[320px]">
                {t(`epilogue.honours.${key}.label`)}
              </dt>
              <dd className="order-1 font-neue-montreal-bold text-[26px] leading-[32px] 4xl:text-[36px] 4xl:leading-[44px] 5xl:text-[48px] 5xl:leading-[58px] bg-gradient-to-r from-violet-400 via-blue-400 to-amber-400 bg-clip-text text-transparent">
                {t(`epilogue.honours.${key}.value`)}
              </dd>
            </div>
          ))}
        </dl>
      </ScrollReveal>

      <div className="flex flex-col items-center w-full gap-[56px] 2xl:gap-[90px] 4xl:gap-[120px] 5xl:gap-[150px] pt-[12px] 2xl:pt-[24px]">
        {/* Solar system: 3 atoms in translation around the white sun */}
        <ScrollReveal from={{ y: 50 }}>
          <System
            label={t("epilogue.system")}
            className="w-[180px] sm-md:w-[220px] 2xl:w-[263px] 4xl:w-[360px] 5xl:w-[480px]"
          />
        </ScrollReveal>

        {/* Final quote (types again every time it enters the viewport) + author */}
        <figure className="flex flex-col items-center w-full gap-[20px] 2xl:gap-[28px] 4xl:gap-[36px]">
          <Quote content={t("epilogue.quote")} variant="secondary" />
          <ScrollReveal from={{ y: 16 }}>
            <figcaption className="flex items-center gap-[5px] 4xl:gap-[8px]">
              <span
                aria-hidden="true"
                className="cosmic-line-horizontal block h-px w-[48px] 4xl:w-[64px] 5xl:w-[88px] rounded-[16px]"
              />
              <span className="font-manrope-light text-slate-300 text-[12px] leading-[20px] 2xl:text-[14px] 4xl:text-[18px] 4xl:leading-[26px] 5xl:text-[24px] 5xl:leading-[32px] tracking-[0.04em] capitalize">
                {t("epilogue.author")}
              </span>
            </figcaption>
          </ScrollReveal>
        </figure>
      </div>

      {/* Final note with gradient text (wrapper shrinks to the text so the whole gradient is visible) */}
      <ScrollReveal from={{ y: 24 }} className="max-w-full">
        <Display
          as="p"
          content={t("epilogue.note")}
          variant="secondary"
          className="uppercase"
        />
      </ScrollReveal>
    </div>
  );
};

export default Epilogue;
