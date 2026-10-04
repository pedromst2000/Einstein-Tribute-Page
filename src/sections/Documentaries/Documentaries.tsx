import React, { useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import SectionTitle from "../../components/SectionTitle";
import Text from "../../components/Text";
import ScrollReveal from "../../components/ScrollReveal";
import VideoPlayer from "./components/VideoPlayer";
import data from "../../data/data.json";
import type { Documentary } from "../../types/documentary";

const videos: Documentary[] = data.documentaries;
const SWIPE_THRESHOLD = 60;

const slideVariants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 80 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -80 }),
};

const Documentaries: React.FC = () => {
  const { t } = useTranslation();
  const [[index, direction], setSlide] = useState<[number, number]>([0, 0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const video = videos[index];

  const goTo = (nextIndex: number): void => {
    const wrapped = (nextIndex + videos.length) % videos.length;
    setSlide([wrapped, nextIndex > index ? 1 : -1]);
    setIsPlaying(false);
  };

  // Phones/tablets: swipe the thumbnail left/right
  const handleDragEnd = (_: unknown, info: PanInfo): void => {
    if (info.offset.x < -SWIPE_THRESHOLD) goTo(index + 1);
    else if (info.offset.x > SWIPE_THRESHOLD) goTo(index - 1);
  };

  const arrowClasses =
    "items-center justify-center shrink-0 size-[40px] sm-md:size-[48px] 4xl:size-[64px] rounded-full border border-white/15 bg-slate-950/55 backdrop-blur-sm text-white transition-[background-color,border-color,color,box-shadow] duration-300 cursor-pointer";
  const prevArrow = `${arrowClasses} hover:border-violet-400/70 hover:text-violet-400 hover:shadow-[0_0_12px_-6px_rgba(139,92,246,0.6)]`;
  const nextArrow = `${arrowClasses} hover:border-amber-400/70 hover:text-amber-400 hover:shadow-[0_0_12px_-6px_rgba(245,158,11,0.5)]`;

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
        className="flex flex-col items-center w-full gap-[32px] sm-md:gap-[40px] 2xl:gap-[48px] 4xl:gap-[64px]"
      >
        {/* Index of all documentaries (above the video): swipe strip on phones, grid on desktop */}
        <ul className="no-scrollbar flex lg:grid lg:grid-cols-5 w-full gap-[12px] lg:gap-[16px] 4xl:gap-[24px] overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-[4px]">
          {videos.map((item, itemIndex) => {
            const isActive = itemIndex === index;
            return (
              <li
                key={item.id}
                className="shrink-0 w-[150px] sm-md:w-[190px] lg:w-auto snap-start"
              >
                <ScrollReveal order={itemIndex} from={{ y: 50 }}>
                  <button
                    type="button"
                    onClick={() => goTo(itemIndex)}
                    aria-label={t("documentaries.goTo", {
                      number: itemIndex + 1,
                    })}
                    aria-current={isActive}
                    className="group flex w-full flex-col gap-[10px] text-left cursor-pointer"
                  >
                    <span
                      className={`relative block w-full aspect-video overflow-hidden rounded-[12px] 4xl:rounded-[16px] border transition-[border-color,opacity] duration-300 ${
                        isActive
                          ? "border-amber-400/80 opacity-100"
                          : "border-white/10 opacity-55 group-hover:opacity-90"
                      }`}
                    >
                      <img
                        src={`https://i.ytimg.com/vi/${item.youtubeId}/mqdefault.jpg`}
                        alt=""
                        width={320}
                        height={180}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    </span>
                    <span
                      className={`line-clamp-2 font-manrope-medium text-[13px] leading-[18px] 4xl:text-[17px] 4xl:leading-[24px] transition-colors ${
                        isActive
                          ? "text-white"
                          : "text-slate-300 group-hover:text-white"
                      }`}
                    >
                      {item.title}
                    </span>
                  </button>
                </ScrollReveal>
              </li>
            );
          })}
        </ul>

        {/* Stage: arrows outside the video (never mistaken for player controls),
            the whole row spans the frame like the header */}
        <ScrollReveal from={{ y: 60 }} className="w-full">
          <div className="flex w-full items-center gap-[16px] lg:gap-[24px] 4xl:gap-[36px]">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label={t("documentaries.previous")}
              className={`${prevArrow} hidden sm-md:flex`}
            >
              <ChevronLeft
                aria-hidden="true"
                className="size-[22px] 4xl:size-[30px]"
              />
            </button>

            <div className="card-gradient relative min-w-0 flex-1 aspect-video overflow-hidden rounded-[20px] 4xl:rounded-[28px] shadow-[0_20px_45px_-30px_rgba(59,130,246,0.35)]">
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
                  className="absolute inset-0 overflow-hidden rounded-[18.5px] 4xl:rounded-[26.5px]"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} / ${videos.length}`}
                >
                  <VideoPlayer
                    video={video}
                    isPlaying={isPlaying}
                    onPlay={() => setIsPlaying(true)}
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => goTo(index + 1)}
              aria-label={t("documentaries.next")}
              className={`${nextArrow} hidden sm-md:flex`}
            >
              <ChevronRight
                aria-hidden="true"
                className="size-[22px] 4xl:size-[30px]"
              />
            </button>
          </div>
        </ScrollReveal>

        {/* Caption */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={video.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col items-center gap-[12px] 2xl:gap-[14px] 4xl:gap-[20px] text-center px-[8px] max-w-[720px] 4xl:max-w-[1000px] min-h-[170px] 4xl:min-h-[230px]"
            aria-live="polite"
          >
            <ScrollReveal order={0} from={{ y: 24 }}>
              <p className="font-manrope-medium text-[11px] 2xl:text-[12px] 4xl:text-[16px] tracking-[0.14em] uppercase text-blue-400">
                {video.channel}
              </p>
            </ScrollReveal>
            <ScrollReveal order={1} from={{ y: 24 }}>
              <h3 className="font-neue-montreal-bold text-white text-[17px] leading-[24px] 2xl:text-[22px] 2xl:leading-[30px] 4xl:text-[30px] 4xl:leading-[38px]">
                {video.title}
              </h3>
            </ScrollReveal>
            <ScrollReveal order={2} from={{ y: 24 }}>
              <p className="font-manrope-regular text-slate-300 text-[14px] leading-[22px] 2xl:text-[16px] 2xl:leading-[26px] 4xl:text-[21px] 4xl:leading-[32px]">
                {t(`documentaries.videos.${video.id}`)}
              </p>
            </ScrollReveal>
            <ScrollReveal order={3} from={{ y: 24 }}>
              <a
                href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-[12px] 2xl:mt-[16px] inline-flex items-center gap-[8px] rounded-full border border-amber-500/50 bg-amber-500/8 px-[16px] py-[8px] 4xl:px-[22px] 4xl:py-[12px] font-manrope-semibold text-[13px] 4xl:text-[18px] text-amber-300 transition-[background-color,border-color,color] duration-300 hover:bg-amber-500/20 hover:border-amber-400 hover:text-amber-200"
              >
                {t("documentaries.watchOnYoutube")}
                <ExternalLink
                  aria-hidden="true"
                  className="size-[14px] 4xl:size-[20px]"
                />
              </a>
            </ScrollReveal>
          </motion.div>
        </AnimatePresence>
      </section>
    </div>
  );
};

export default Documentaries;
