import React from "react";
import { useTranslation } from "react-i18next";
import { BookOpen, ExternalLink, FlaskConical, ScrollText } from "lucide-react";
import SectionTitle from "../../components/SectionTitle";
import Text from "../../components/Text";
import ScrollReveal from "../../components/ScrollReveal";
import Formula from "../../components/Formula";
import { PAPERS, type Paper, type PaperAccent } from "../../data/papers";

/** Accent-specific classes (full class names so Tailwind can detect them) */
const ACCENTS: Record<
  PaperAccent,
  {
    line: string;
    label: string;
    equation: string;
    glow: string;
    dot: string;
    rail: string;
  }
> = {
  violet: {
    line: "bg-violet-400",
    label: "text-violet-300",
    equation: "text-violet-200",
    dot: "border-violet-400 bg-violet-400/20 text-violet-300",
    rail: "from-violet-400/70 to-violet-400/10",
    glow: "hover:shadow-[0_24px_60px_-30px_rgba(167,139,250,0.55)] hover:border-violet-400/40",
  },
  blue: {
    line: "bg-blue-400",
    label: "text-blue-300",
    equation: "text-blue-200",
    dot: "border-blue-400 bg-blue-400/20 text-blue-300",
    rail: "from-blue-400/70 to-blue-400/10",
    glow: "hover:shadow-[0_24px_60px_-30px_rgba(96,165,250,0.55)] hover:border-blue-400/40",
  },
  amber: {
    line: "bg-amber-500",
    label: "text-amber-400",
    equation: "text-amber-200",
    dot: "border-amber-500 bg-amber-500/20 text-amber-400",
    rail: "from-amber-500/70 to-amber-500/10",
    glow: "hover:shadow-[0_24px_60px_-30px_rgba(245,158,11,0.5)] hover:border-amber-500/40",
  },
};

/**
 * The two dates of a theory, kept apart: when Einstein published it, and when an
 * experiment first proved it right (with who did it)
 */
const Milestones: React.FC<{ paper: Paper }> = ({ paper }) => {
  const { t } = useTranslation();
  const accent = ACCENTS[paper.accent];
  const steps = [
    {
      icon: ScrollText,
      year: paper.published,
      label: t(`papers.items.${paper.key}.publishedLabel`),
      detail: t(`papers.items.${paper.key}.published`),
    },
    {
      icon: FlaskConical,
      year: paper.confirmed,
      label: t(`papers.items.${paper.key}.confirmedLabel`),
      detail: t(`papers.items.${paper.key}.confirmedBy`),
    },
  ];
  return (
    <ol
      aria-label={t("papers.milestones")}
      className="relative mt-[14px] grid grid-cols-2 gap-[12px]"
    >
      {/* The span of years between the paper and its proof */}
      <span
        aria-hidden="true"
        className={`absolute left-[14px] right-[calc(50%-8px)] top-[13px] h-px bg-linear-to-r ${accent.rail} 4xl:left-[18px] 4xl:top-[17px]`}
      />
      {steps.map(({ icon: Icon, year, label, detail }) => (
        <li key={label} className="relative flex flex-col">
          <span
            aria-hidden="true"
            className={`flex items-center justify-center size-[28px] 4xl:size-[36px] rounded-full border ${accent.dot}`}
          >
            <Icon className="size-[13px] 4xl:size-[17px]" strokeWidth={1.8} />
          </span>
          <span className="mt-[8px] font-manrope-semibold text-[10.5px] 4xl:text-[13px] 5xl:text-[17px] uppercase tracking-[0.14em] text-slate-500">
            {label}
          </span>
          <time
            dateTime={String(year)}
            className="font-neue-montreal-bold text-[20px] leading-[24px] 4xl:text-[26px] 4xl:leading-[32px] 5xl:text-[34px] 5xl:leading-[42px] text-white"
          >
            {year}
          </time>
          <span className="font-manrope-regular text-[12px] leading-[17px] 4xl:text-[15px] 4xl:leading-[22px] 5xl:text-[20px] 5xl:leading-[28px] text-slate-400">
            {detail}
          </span>
        </li>
      ))}
    </ol>
  );
};

/**
 * One exhibit: the idea in a sentence, its two dates (published / confirmed), the
 * equation with what each symbol means and where it applies, and its source
 */
const Exhibit: React.FC<{ paper: Paper; index: number }> = ({
  paper,
  index,
}) => {
  const { t } = useTranslation();
  const accent = ACCENTS[paper.accent];
  const meanings = t(`papers.items.${paper.key}.symbols`, {
    returnObjects: true,
  }) as string[];

  return (
    <article
      className={`group relative flex h-full w-full flex-col overflow-hidden rounded-[18px] border border-white/8 bg-slate-950/55 p-[20px] 2xl:p-[24px] 4xl:p-[32px] 5xl:p-[44px] backdrop-blur-md transition-[transform,box-shadow,border-color] duration-500 hover:-translate-y-[6px] ${accent.glow}`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-0 top-0 h-[2px] w-[56px] transition-[width] duration-700 group-hover:w-full ${accent.line}`}
      />
      <p
        className={`font-manrope-semibold text-[11px] 4xl:text-[14px] 5xl:text-[18px] uppercase tracking-[0.16em] ${accent.label}`}
      >
        {t("papers.exhibit")} {String(index + 1).padStart(2, "0")}
      </p>
      <h3 className="mt-[12px] font-neue-montreal-bold text-white text-[18px] leading-[24px] 2xl:text-[20px] 2xl:leading-[28px] 4xl:text-[26px] 4xl:leading-[34px] 5xl:text-[34px] 5xl:leading-[44px]">
        {t(`papers.items.${paper.key}.title`)}
      </h3>
      <p
        className={`mt-[2px] font-cormorant-garamond-italic text-[17px] leading-[22px] 2xl:text-[19px] 4xl:text-[25px] 4xl:leading-[32px] 5xl:text-[32px] 5xl:leading-[40px] ${accent.equation}`}
      >
        {t(`papers.items.${paper.key}.tagline`)}
      </p>
      <p className="mt-[8px] font-manrope-regular text-slate-300 text-[14px] leading-[22px] 2xl:text-[15px] 2xl:leading-[24px] 4xl:text-[20px] 4xl:leading-[32px] 5xl:text-[26px] 5xl:leading-[40px]">
        {t(`papers.items.${paper.key}.idea`)}
      </p>

      <Milestones paper={paper} />

      {/* The equation, then the meaning of each of its symbols */}
      <div className="mt-[16px] mb-[16px] rounded-[14px] border border-white/6 bg-white/[0.03] px-[14px] py-[12px] 4xl:px-[20px] 4xl:py-[16px]">
        <Formula
          value={paper.equation}
          className={`font-cormorant-garamond-italic lining-nums text-[28px] leading-[36px] 2xl:text-[32px] 4xl:text-[42px] 4xl:leading-[52px] 5xl:text-[56px] 5xl:leading-[68px] ${accent.equation}`}
        />
        <dl
          aria-label={t("papers.legend")}
          className="mt-[8px] grid grid-cols-[auto_1fr] gap-x-[10px] gap-y-[3px] font-manrope-regular text-[12px] leading-[18px] 4xl:text-[15px] 4xl:leading-[23px] 5xl:text-[20px] 5xl:leading-[30px]"
        >
          {paper.symbols.map((symbol, i) => (
            <React.Fragment key={symbol}>
              <dt
                className={`font-cormorant-garamond-italic lining-nums text-[15px] 4xl:text-[19px] 5xl:text-[25px] ${accent.label}`}
              >
                <Formula value={symbol} as="span" />
              </dt>
              <dd className="text-slate-400">{meanings[i]}</dd>
            </React.Fragment>
          ))}
        </dl>
        {/* Where the equation applies (its exact form, its limits) */}
        <Formula
          as="p"
          value={t(`papers.items.${paper.key}.note`)}
          className="mt-[10px] border-t border-white/6 pt-[8px] font-manrope-regular text-[11.5px] leading-[17px] 4xl:text-[14.5px] 4xl:leading-[22px] 5xl:text-[19px] 5xl:leading-[28px] text-slate-500"
        />
      </div>

      {/* Sources: the theory (Einstein's paper) and its first confirmation */}
      <div className="mt-auto border-t border-white/6 pt-[12px]">
        <p className="flex items-center gap-[6px] font-manrope-semibold text-[10.5px] 4xl:text-[13px] 5xl:text-[17px] uppercase tracking-[0.16em] text-slate-500">
          <BookOpen
            aria-hidden="true"
            className="size-[12px] 4xl:size-[16px] shrink-0"
          />
          {t("papers.source")}
        </p>
        <ul className="mt-[8px] flex flex-col gap-[6px]">
          {(["theory", "confirmation"] as const).map((role) => {
            const source = paper.sources[role];
            return (
              <li key={role}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/source flex items-start gap-[10px] rounded-[10px] border border-white/6 bg-white/[0.02] px-[10px] py-[8px] 4xl:px-[14px] 4xl:py-[10px] transition-colors duration-300 hover:border-white/15 hover:bg-white/[0.05]"
                >
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block font-manrope-semibold text-[10px] 4xl:text-[12.5px] 5xl:text-[16px] uppercase tracking-[0.12em] ${accent.label}`}
                    >
                      {t(
                        role === "theory"
                          ? "papers.sourceTheory"
                          : "papers.sourceConfirmation",
                      )}
                      <span className="text-slate-600"> · </span>
                      <span className="text-slate-500">{source.site}</span>
                    </span>
                    <span className="mt-[2px] block font-manrope-regular text-[12px] leading-[17px] 4xl:text-[15px] 4xl:leading-[22px] 5xl:text-[20px] 5xl:leading-[28px] text-slate-300 transition-colors group-hover/source:text-white">
                      {source.label}
                    </span>
                  </span>
                  <ExternalLink
                    aria-hidden="true"
                    className={`mt-[2px] size-[13px] 4xl:size-[17px] shrink-0 ${accent.label}`}
                  />
                  <span className="sr-only">
                    {" "}
                    ({t("epilogue.nobel.newTab")})
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
};

/**
 * Theories - a small museum room: six of Einstein's ideas, one exhibit each
 * (what it says, the equation and its symbols, and its source)
 */
const Papers: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center py-[35px] sm-md:py-[52px] lg:py-[60px] 2xl:py-[80px] 4xl:py-[100px] 5xl:py-[120px] gap-[28px] sm-md:gap-[40px] 2xl:gap-[52px] 4xl:gap-[64px] 5xl:gap-[80px]">
      <ScrollReveal>
        <SectionTitle
          whitePart={t("papers.titleWhite")}
          coloredPart={t("papers.titleColored")}
          variant="main"
          colorItalic="text-blue-400"
        />
      </ScrollReveal>
      <ScrollReveal order={1}>
        <Text
          variant="body1"
          fontWeight="light"
          color="text-white"
          className="text-center max-w-[280px] sm:max-w-[360px] sm-md:max-w-[520px] lg:max-w-[640px] 2xl:max-w-[760px] 4xl:max-w-[980px] 5xl:max-w-[1300px]"
        >
          {t("papers.intro")}
        </Text>
      </ScrollReveal>

      <div className="grid w-full grid-cols-1 sm-md:grid-cols-2 lg:grid-cols-3 gap-[14px] sm-md:gap-[18px] lg:gap-[22px] 4xl:gap-[32px] 5xl:gap-[44px]">
        {PAPERS.map((paper, index) => (
          <ScrollReveal
            key={paper.key}
            order={index % 3}
            from={{ y: 50 }}
            tilt={18}
            className="flex [perspective:1000px]"
          >
            <Exhibit paper={paper} index={index} />
          </ScrollReveal>
        ))}
      </div>
    </div>
  );
};

export default Papers;
