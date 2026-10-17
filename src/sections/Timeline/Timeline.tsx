import React, { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { useTranslation } from "react-i18next";
import SectionTitle from "../../components/SectionTitle";
import ScrollReveal from "../../components/ScrollReveal";
import Event from "./components/Event";
import data from "../../data/data.json";
import type { TimelineEvent } from "../../types/timeline";

const events = data.events as TimelineEvent[];

const Timeline: React.FC = () => {
  const { t } = useTranslation();
  const listRef = useRef<HTMLOListElement>(null);

  // A comet travels down the rail with the scroll (and back up when scrolling up),
  // drawing the gradient behind it and lighting up each milestone it reaches
  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ["start 52%", "end 52%"],
  });
  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 28,
    restDelta: 0.001,
  });
  const cometTop = useTransform(progress, (value) => `${value * 100}%`);
  const cometOpacity = useTransform(progress, [0, 0.02, 0.98, 1], [0, 1, 1, 0]);
  // The drawn part of the rail is revealed (clipped), not stretched: the gradient keeps
  // the full height of the timeline, so its colours change at the pace of the journey
  const railClip = useTransform(
    progress,
    (value) => `inset(0 0 ${(1 - value) * 100}% 0)`,
  );

  return (
    <div className="flex flex-col items-center justify-center py-[35px] sm-md:py-[52px] lg:py-[60px] 2xl:py-[80px] 4xl:py-[100px] 5xl:py-[120px] gap-[48px] sm-md:gap-[72px] 2xl:gap-[88px] 4xl:gap-[110px] 5xl:gap-[140px]">
      <ScrollReveal>
        <SectionTitle
          whitePart={t("timeline.titleWhite")}
          coloredPart={t("timeline.titleColored")}
          variant="main"
          colorItalic="text-violet-400"
        />
      </ScrollReveal>

      <div className="relative w-full max-w-[1200px] 4xl:max-w-[1700px] 5xl:max-w-[2300px]">
        {/* Rail: faint track + gradient drawn by the comet (left on phones, centered from tablets) */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-[12px] sm-md:left-1/2 w-[2px] -translate-x-1/2 rounded-full bg-white/8"
        >
          <motion.div
            className="cosmic-line-vertical size-full rounded-full"
            style={{ clipPath: railClip }}
          />
          {/* Comet: glowing head with a tail pointing up the rail */}
          <motion.div
            className="absolute left-1/2 -translate-x-1/2"
            style={{ top: cometTop, opacity: cometOpacity }}
          >
            <span className="timeline-comet-tail absolute bottom-0 left-1/2 -translate-x-1/2 w-[3px] h-[90px] 4xl:h-[130px] rounded-full" />
            <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 size-[10px] 4xl:size-[14px] rounded-full bg-white shadow-[0_0_14px_5px_rgba(201,151,249,0.75),0_0_30px_10px_rgba(96,165,250,0.35)]" />
          </motion.div>
        </div>

        <ol
          ref={listRef}
          className="relative flex flex-col gap-[56px] sm-md:gap-[80px] 2xl:gap-[96px] 4xl:gap-[130px] 5xl:gap-[170px]"
        >
          {events.map((event, index) => (
            <Event key={event.id} event={event} index={index} />
          ))}
        </ol>
      </div>
    </div>
  );
};

export default Timeline;
