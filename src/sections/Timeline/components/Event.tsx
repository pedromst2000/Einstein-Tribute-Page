import React, { useRef, useState } from "react";
import {
  motion,
  useInView,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useTranslation } from "react-i18next";
import NodeAtom from "../../../components/NodeAtom";
import EventImage from "./EventImage";
import type { TimelineEvent } from "../../../types/timeline";
import { accentAt, accentStyles } from "../../../types/timeline";
import { useBlackHoleScroll } from "../../../hooks/useBlackHoleScroll";
import { useMotionLevel } from "../../../hooks/useMotionLevel";

type EventProps = {
  event: TimelineEvent;
  index: number;
};

/** Maps the row progress to a value (helper to keep the JSX readable) */
const useRange = (
  progress: MotionValue<number>,
  input: number[],
  output: number[],
) => useTransform(progress, input, output);

/**
 * One timeline row (Figma layout).
 * Phones:   [rail | text]      Tablets+: [text | rail | image] (alternating sides)
 *           [     | image]
 *
 * Scroll animation ("the comet lights up the milestone"), fully reversible:
 * as the comet on the rail reaches the row, the atom ignites with a shock-wave ring,
 * the text materialises out of a blur and the photo unfolds in 3D from the rail.
 * Scrolling back up, the row is sucked into a black hole as it leaves the viewport.
 */
const Event: React.FC<EventProps> = ({ event, index }) => {
  const { t } = useTranslation();
  const rowRef = useRef<HTMLLIElement>(null);
  const accent = accentAt(index);
  const styles = accentStyles[accent];
  // Layout (tablets+): the rows alternate sides of the centered rail
  const textOnLeft = index % 2 === 0;
  // Animation direction. Phones: the rail is on the left, so the text and the photo are always
  // to its right - sliding in from the left would cross the atom. Read once on mount.
  const [railCentered] = useState(
    () => window.matchMedia("(min-width: 768px)").matches,
  );
  const textEntersFromLeft = railCentered && textOnLeft;
  const imageOnRight = !railCentered || textOnLeft;
  // Graphics settings: "reduced" fades only (no blur or 3D unfolding), "off" is static
  const motionLevel = useMotionLevel();
  const title = t(`timeline.events.${event.year}.title`);
  // Scrolling back up, the whole row is pulled into the black hole
  const blackHole = useBlackHoleScroll(rowRef, { from: { y: 0 } });

  // Only the full level is scroll-linked (tracking the row measures it on every scrolled
  // frame). "reduced" plays a short reveal once the row comes into view (an
  // IntersectionObserver, nothing measured while scrolling): light for phones
  const full = motionLevel === "full";
  const reduced = motionLevel === "reduced";
  const { scrollYProgress } = useScroll({
    target: full ? rowRef : undefined,
    offset: ["start 85%", "center 52%"],
  });
  const seen = useInView(rowRef, { once: true, margin: "0px 0px -15% 0px" });
  const reveal = { duration: 0.6, ease: "easeOut" } as const;
  const progress = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 26,
    restDelta: 0.001,
  });

  // Atom: dim → ignites, then a ring expands like a shock wave
  const atomScale = useRange(progress, [0, 0.75, 1], [0.5, 1.15, 1]);
  const atomOpacity = useRange(progress, [0, 0.7], [0.2, 1]);
  const rippleScale = useRange(progress, [0.7, 1], [1, 2.6]);
  const rippleOpacity = useRange(progress, [0.7, 0.8, 1], [0, 0.7, 0]);

  // Text: materialises from a blur, sliding from its side
  const textOpacity = useRange(progress, [0.25, 0.85], [0, 1]);
  const textX = useRange(
    progress,
    [0.25, 1],
    [textEntersFromLeft ? -36 : 36, 0],
  );
  const textBlur = useRange(progress, [0.25, 0.9], [8, 0]);
  const textFilter = useTransform(textBlur, (value) => `blur(${value}px)`);

  // Image: unfolds in 3D from the rail
  const imageOpacity = useRange(progress, [0.35, 0.9], [0, 1]);
  const imageRotate = useRange(
    progress,
    [0.35, 1],
    [imageOnRight ? -70 : 70, 0],
  );
  const imageScale = useRange(progress, [0.35, 1], [0.8, 1]);

  return (
    <motion.li
      ref={rowRef}
      style={blackHole}
      className="relative grid grid-cols-[24px_1fr] gap-x-[16px] gap-y-[16px] sm-md:grid-cols-[1fr_32px_1fr] sm-md:gap-x-[32px] 2xl:gap-x-[43px] 4xl:grid-cols-[1fr_42px_1fr] 4xl:gap-x-[60px] 5xl:grid-cols-[1fr_56px_1fr] 5xl:gap-x-[80px] sm-md:items-center"
    >
      {/* Atom on the rail (items-start: on phones the cell spans two rows - a stretched
          wrapper would turn the shock-wave ring into a tall pill) */}
      <div className="col-start-1 row-start-1 row-span-2 sm-md:row-span-1 sm-md:col-start-2 flex items-start justify-center pt-[4px] sm-md:items-center sm-md:pt-0">
        <motion.div
          className="relative"
          style={
            full
              ? { scale: atomScale, opacity: atomOpacity }
              : reduced
                ? undefined
                : { scale: 1, opacity: 1 }
          }
          animate={
            reduced
              ? { scale: seen ? 1 : 0.5, opacity: seen ? 1 : 0.2 }
              : undefined
          }
          transition={reveal}
        >
          <motion.span
            aria-hidden="true"
            className={`absolute inset-0 rounded-full border-2 ${styles.ripple}`}
            style={
              full
                ? { scale: rippleScale, opacity: rippleOpacity }
                : { opacity: 0 }
            }
          />
          <NodeAtom accent={accent} />
        </motion.div>
      </div>

      {/* Text */}
      <motion.div
        style={
          full
            ? { opacity: textOpacity, x: textX, filter: textFilter }
            : reduced
              ? { filter: "none" }
              : { opacity: 1, x: 0, filter: "none" }
        }
        animate={
          reduced
            ? {
                opacity: seen ? 1 : 0,
                x: seen ? 0 : textEntersFromLeft ? -36 : 36,
              }
            : undefined
        }
        transition={reveal}
        className={`col-start-2 row-start-1 flex flex-col gap-[8px] 2xl:gap-[12px] 4xl:gap-[16px] ${
          textOnLeft
            ? "sm-md:col-start-1 sm-md:items-end sm-md:text-right"
            : "sm-md:col-start-3"
        }`}
      >
        <p
          className={`font-neue-montreal-bold tracking-[0.05em] text-[16px] leading-[22px] sm-md:text-[18px] 2xl:text-[20px] 2xl:leading-[28px] 4xl:text-[28px] 4xl:leading-[36px] 5xl:text-[36px] 5xl:leading-[44px] ${styles.year}`}
        >
          <time dateTime={String(event.year)}>{event.year}</time>
        </p>
        <h3 className="font-neue-montreal-bold text-white text-[15px] leading-[22px] sm-md:text-[16px] 2xl:text-[18px] 2xl:leading-[26px] 4xl:text-[24px] 4xl:leading-[32px] 5xl:text-[32px] 5xl:leading-[40px]">
          {title}
        </h3>
        <p className="font-manrope-regular text-slate-300 tracking-[0.02em] text-[14px] leading-[22px] 2xl:text-[16px] 2xl:leading-[26px] 4xl:text-[22px] 4xl:leading-[34px] 5xl:text-[28px] 5xl:leading-[42px] max-w-[407px] 4xl:max-w-[560px] 5xl:max-w-[760px]">
          {t(`timeline.events.${event.year}.description`)}
        </p>
      </motion.div>

      {/* Image (perspective on the wrapper gives the 3D unfold) */}
      <div
        className={`col-start-2 row-start-2 sm-md:row-start-1 [perspective:800px] ${
          textOnLeft
            ? "sm-md:col-start-3 sm-md:justify-self-start"
            : "sm-md:col-start-1 sm-md:justify-self-end"
        }`}
      >
        <motion.div
          animate={reduced ? { opacity: seen ? 1 : 0 } : undefined}
          transition={reveal}
          style={
            !full
              ? reduced
                ? { rotateY: 0, scale: 1 }
                : { opacity: 1, rotateY: 0, scale: 1 }
              : {
                  opacity: imageOpacity,
                  rotateY: imageRotate,
                  scale: imageScale,
                  transformOrigin: imageOnRight
                    ? "left center"
                    : "right center",
                }
          }
        >
          <EventImage
            src={event.image}
            smallSrc={event.imageSmall}
            alt={`${title} (${event.year})`}
            accent={accent}
          />
          {/* Where the photo comes from, right under it */}
          {event.source && (
            <p
              // As wide as the photo and always read left to right, on both sides of the rail
              className="mt-[8px] w-[100px] sm-md:w-[120px] 2xl:w-[140px] 4xl:w-[190px] 5xl:w-[260px] text-left font-manrope-regular text-[11px] leading-[16px] 4xl:text-[13px] 4xl:leading-[18px] 5xl:text-[17px] 5xl:leading-[24px] tracking-[0.02em] text-slate-400"
            >
              {t("timeline.photo")}:{" "}
              <a
                href={event.source}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-white/15 underline-offset-[3px] transition-colors duration-300 hover:text-slate-200"
              >
                {event.credit ?? "Wikimedia Commons"}
                <span className="sr-only"> ({t("footer.newTab")})</span>
              </a>
            </p>
          )}
        </motion.div>
      </div>
    </motion.li>
  );
};

export default Event;
