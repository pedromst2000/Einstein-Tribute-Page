import React, { useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  ExternalLink,
  Play,
} from "lucide-react";
import SectionTitle from "../../components/SectionTitle";
import Text from "../../components/Text";
import ScrollReveal from "../../components/ScrollReveal";
import VideoPlayer from "./components/VideoPlayer";
import data from "../../data/data.json";
import type { Documentary } from "../../types/documentary";
import { cosmicSound } from "../../utils/cosmos/sound";

const videos: Documentary[] = data.documentaries;
const SWIPE_THRESHOLD = 60;

const slideVariants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 80 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -80 }),
};

/** The text of the documentary on show, as one block (it changes with the video) */
const infoVariants = {
  enter: (direction: number) => ({ opacity: 0, y: 14, x: direction * 24 }),
  center: { opacity: 1, y: 0, x: 0 },
  exit: (direction: number) => ({ opacity: 0, y: -10, x: direction * -24 }),
};

const pad = (value: number): string => String(value).padStart(2, "0");

const ARROW =
  "flex items-center justify-center shrink-0 size-[40px] 4xl:size-[56px] rounded-full border border-white/15 bg-white/5 text-white transition-[background-color,border-color,color,box-shadow] duration-300 cursor-pointer hover:border-violet-400/70 hover:text-violet-300 hover:shadow-[0_0_16px_-6px_rgba(139,92,246,0.7)]";

/**
 * Documentaries - a small cinema: the video on show with what it is about right beside
 * it (title, channel, topic and summary, all in one block), the arrows and the position,
 * and the whole programme below as a playlist.
 */
const Documentaries: React.FC = () => {
  const { t } = useTranslation();
  const [[index, direction], setSlide] = useState<[number, number]>([0, 0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const video = videos[index];

  const goTo = (nextIndex: number): void => {
    const wrapped = (nextIndex + videos.length) % videos.length;
    if (wrapped !== index) cosmicSound.play("select");
    setSlide([wrapped, nextIndex > index ? 1 : -1]);
    setIsPlaying(false);
  };

  // Phones/tablets: swipe the thumbnail left/right
  const handleDragEnd = (_: unknown, info: PanInfo): void => {
    if (info.offset.x < -SWIPE_THRESHOLD) goTo(index + 1);
    else if (info.offset.x > SWIPE_THRESHOLD) goTo(index - 1);
  };

  const info = (
    <AnimatePresence mode="wait" initial={false} custom={direction}>
      <motion.div
        key={video.id}
        custom={direction}
        variants={infoVariants}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col"
        aria-live="polite"
      >
        <p className="flex flex-wrap items-center gap-[8px] font-manrope-semibold text-[11px] 2xl:text-[12px] 4xl:text-[16px] tracking-[0.14em] uppercase">
          <span className="text-blue-300">{video.channel}</span>
          <span aria-hidden="true" className="text-slate-600">
            •
          </span>
          <span className="text-violet-300">
            {t(`documentaries.topics.${video.id}`)}
          </span>
        </p>
        <h3 className="mt-[8px] font-neue-montreal-bold text-white text-[20px] leading-[27px] 2xl:text-[24px] 2xl:leading-[32px] 4xl:text-[32px] 4xl:leading-[42px] 5xl:text-[42px] 5xl:leading-[54px]">
          {t(`documentaries.titles.${video.id}`)}
        </h3>
        <p className="mt-[10px] font-manrope-regular text-slate-300 text-[14px] leading-[22px] 2xl:text-[15.5px] 2xl:leading-[25px] 4xl:text-[20px] 4xl:leading-[32px] 5xl:text-[26px] 5xl:leading-[40px]">
          {t(`documentaries.videos.${video.id}`)}
        </p>
        <div className="mt-[18px] 4xl:mt-[26px] flex flex-wrap items-center gap-[10px]">
          {!isPlaying && (
            <button
              type="button"
              onClick={() => {
                cosmicSound.play("click");
                setIsPlaying(true);
              }}
              className="play-button inline-flex items-center gap-[8px] rounded-full px-[18px] py-[9px] 4xl:px-[24px] 4xl:py-[13px] font-manrope-semibold text-[13px] 4xl:text-[18px] text-white [text-shadow:0_1px_6px_rgba(2,3,15,0.7)] transition-transform duration-300 hover:scale-105 cursor-pointer"
            >
              <Play
                aria-hidden="true"
                className="size-[14px] fill-white text-white"
              />
              {t("documentaries.watchHere")}
            </button>
          )}
          <a
            href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-[8px] rounded-full border border-amber-500/50 bg-amber-500/8 px-[16px] py-[8px] 4xl:px-[22px] 4xl:py-[12px] font-manrope-semibold text-[13px] 4xl:text-[18px] text-amber-300 transition-[background-color,border-color,color] duration-300 hover:bg-amber-500/20 hover:border-amber-400 hover:text-amber-200"
          >
            {t("documentaries.watchOnYoutube")}
            <ExternalLink
              aria-hidden="true"
              className="size-[14px] 4xl:size-[20px]"
            />
            <span className="sr-only">({t("footer.newTab")})</span>
          </a>
        </div>
      </motion.div>
    </AnimatePresence>
  );

  return (
    <div className="flex flex-col items-center justify-center py-[48px] sm-md:py-[64px] 2xl:py-[80px] 4xl:py-[110px] gap-[24px] sm-md:gap-[32px] 2xl:gap-[40px] 4xl:gap-[56px]">
      <ScrollReveal>
        <SectionTitle
          whitePart={t("documentaries.titleWhite")}
          coloredPart={t("documentaries.titleColored")}
          variant="main"
          colorItalic="text-blue-400"
        />
      </ScrollReveal>
      <ScrollReveal order={1}>
        <Text
          variant="body1"
          fontWeight="light"
          className="text-center max-w-[300px] sm-md:max-w-[560px] 4xl:max-w-[800px]"
        >
          {t("documentaries.intro")}
        </Text>
      </ScrollReveal>

      <section
        aria-roledescription="carousel"
        aria-label={t("nav.documentaries")}
        className="flex flex-col w-full gap-[20px] sm-md:gap-[28px] 4xl:gap-[40px]"
      >
        {/* Stage: the video and, beside it, what it is about */}
        <ScrollReveal from={{ y: 50 }} className="w-full">
          <div className="card-gradient relative grid w-full grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] overflow-hidden rounded-[22px] 4xl:rounded-[30px] shadow-[0_24px_60px_-34px_rgba(59,130,246,0.45)]">
            <span
              aria-hidden="true"
              className="cosmic-line-horizontal absolute left-0 top-0 z-[2] h-[2px] w-full"
            />
            <div className="relative aspect-video overflow-hidden bg-slate-950">
              <AnimatePresence
                initial={false}
                custom={direction}
                mode="popLayout"
              >
                <motion.div
                  key={video.id}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.45, ease: "easeOut" }}
                  drag={isPlaying ? false : "x"}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={handleDragEnd}
                  className="absolute inset-0 overflow-hidden"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} / ${videos.length}`}
                >
                  <VideoPlayer
                    video={video}
                    isPlaying={isPlaying}
                    onPlay={() => setIsPlaying(true)}
                  />
                  {/* Phones / tablets (the panel sits below): what is on show, on the thumbnail */}
                  {!isPlaying && (
                    <span className="pointer-events-none absolute left-[14px] right-[14px] bottom-[12px] sm-md:left-[20px] sm-md:bottom-[18px] flex lg:hidden flex-col items-start gap-[4px] text-left">
                      <span className="rounded-full bg-slate-950/70 px-[10px] py-[3px] font-manrope-semibold text-[10px] sm-md:text-[11px] 4xl:text-[15px] uppercase tracking-[0.14em] text-blue-300">
                        {video.channel}
                      </span>
                      <span className="line-clamp-2 max-w-[90%] font-neue-montreal-bold text-[15px] leading-[20px] sm-md:text-[19px] sm-md:leading-[25px] 4xl:text-[28px] 4xl:leading-[36px] text-white [text-shadow:0_2px_12px_rgba(2,3,15,0.9)]">
                        {t(`documentaries.titles.${video.id}`)}
                      </span>
                    </span>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Info panel */}
            <div className="flex flex-col justify-between gap-[20px] p-[18px] sm-md:p-[26px] 4xl:p-[38px] 5xl:p-[50px] border-t lg:border-t-0 lg:border-l border-white/8 bg-slate-950/40">
              <div className="flex items-center justify-between gap-[12px]">
                <p className="flex items-center gap-[8px] font-manrope-semibold text-[11px] 4xl:text-[15px] uppercase tracking-[0.16em] text-slate-400">
                  <Clapperboard
                    aria-hidden="true"
                    className="size-[15px] 4xl:size-[20px] text-amber-400"
                  />
                  {t("documentaries.nowShowing")}
                </p>
                <p className="font-neue-montreal-bold text-[15px] 4xl:text-[20px] tabular-nums text-slate-500">
                  <span className="text-white">{pad(index + 1)}</span> /{" "}
                  {pad(videos.length)}
                </p>
              </div>
              {info}
              <div className="flex items-center gap-[10px]">
                <button
                  type="button"
                  onClick={() => goTo(index - 1)}
                  aria-label={t("documentaries.previous")}
                  className={ARROW}
                >
                  <ChevronLeft
                    aria-hidden="true"
                    className="size-[20px] 4xl:size-[28px]"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(index + 1)}
                  aria-label={t("documentaries.next")}
                  className={ARROW}
                >
                  <ChevronRight
                    aria-hidden="true"
                    className="size-[20px] 4xl:size-[28px]"
                  />
                </button>
                {/* Position in the programme */}
                <span
                  aria-hidden="true"
                  className="ml-[6px] flex flex-1 items-center gap-[4px]"
                >
                  {videos.map((item, itemIndex) => (
                    <span
                      key={item.id}
                      className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${
                        itemIndex === index
                          ? "cosmic-line-horizontal"
                          : "bg-white/10"
                      }`}
                    />
                  ))}
                </span>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* The programme: every documentary, the one on show highlighted */}
        <ScrollReveal order={1} from={{ y: 30 }} className="w-full">
          <ul className="no-scrollbar flex lg:grid lg:grid-cols-5 w-full gap-[12px] lg:gap-[16px] 4xl:gap-[24px] overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-[4px]">
            {videos.map((item, itemIndex) => {
              const isActive = itemIndex === index;
              return (
                <li
                  key={item.id}
                  className="shrink-0 w-[160px] sm-md:w-[200px] lg:w-auto snap-start"
                >
                  <button
                    type="button"
                    onClick={() => goTo(itemIndex)}
                    aria-label={t("documentaries.goTo", {
                      number: itemIndex + 1,
                    })}
                    aria-current={isActive}
                    className={`group flex w-full flex-col gap-[10px] rounded-[16px] border p-[8px] 4xl:p-[12px] text-left transition-[border-color,background-color] duration-300 cursor-pointer ${
                      isActive
                        ? "border-violet-400/50 bg-violet-500/8"
                        : "border-transparent hover:border-white/10 hover:bg-white/[0.03]"
                    }`}
                  >
                    <span className="relative block w-full aspect-video overflow-hidden rounded-[10px] 4xl:rounded-[14px]">
                      <img
                        src={`https://i.ytimg.com/vi/${item.youtubeId}/mqdefault.jpg`}
                        alt=""
                        width={320}
                        height={180}
                        loading="lazy"
                        decoding="async"
                        className={`size-full object-cover transition-[transform,opacity] duration-500 group-hover:scale-[1.05] ${
                          isActive
                            ? "opacity-100"
                            : "opacity-60 group-hover:opacity-90"
                        }`}
                      />
                      <span className="absolute left-[6px] top-[6px] rounded-full bg-slate-950/75 px-[7px] py-[1px] font-neue-montreal-bold text-[11px] 4xl:text-[14px] tabular-nums text-white">
                        {pad(itemIndex + 1)}
                      </span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="cosmic-line-horizontal absolute left-0 bottom-0 h-[3px] w-full"
                        />
                      )}
                    </span>
                    <span
                      className={`line-clamp-2 px-[2px] font-manrope-medium text-[13px] leading-[18px] 4xl:text-[17px] 4xl:leading-[24px] transition-colors ${
                        isActive
                          ? "text-white"
                          : "text-slate-400 group-hover:text-white"
                      }`}
                    >
                      {t(`documentaries.titles.${item.id}`)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </ScrollReveal>
      </section>
    </div>
  );
};

export default Documentaries;
