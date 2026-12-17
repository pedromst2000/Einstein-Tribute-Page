import React, { useRef } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import type { CardProps, CardState } from "../types/card";
import { cardAccentStyles } from "../types/card";
import { useIsTouchDevice } from "../hooks/useIsTouchDevice";
import { useMotionLevel } from "../hooks/useMotionLevel";

const SPRING = { stiffness: 220, damping: 22, mass: 0.6 };
const MAX_TILT = 10; // degrees

const STATE_ANIMATION: Record<CardState, { scale: number; opacity: number }> = {
  idle: { scale: 1, opacity: 1 },
  active: { scale: 1.06, opacity: 1 },
  dimmed: { scale: 0.95, opacity: 0.6 },
};

/**
 * Card Component (Figma: Card)
 * Dark glass with a subtle cosmic tint and gradient border.
 * Hover (mouse devices): the card grows and tilts in 3D following the cursor with a
 * soft light glare, while its siblings step back (state "dimmed").
 * Touch devices (no hover): the same 3D feeling is driven by scroll - the card crossing
 * the middle of the screen is in focus (bigger, flat, glare), the others tilt and step back.
 */
const Card: React.FC<CardProps> = ({
  icon: Icon,
  title,
  description,
  accent,
  state = "idle",
  onHoverStart,
  onHoverEnd,
}) => {
  const cardRef = useRef<HTMLElement>(null);
  // Pointer position inside the card (0 → 1)
  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);

  const rotateY = useSpring(
    useTransform(pointerX, [0, 1], [-MAX_TILT, MAX_TILT]),
    SPRING,
  );
  const rotateX = useSpring(
    useTransform(pointerY, [0, 1], [MAX_TILT, -MAX_TILT]),
    SPRING,
  );
  const glareX = useTransform(pointerX, (value) => `${value * 100}%`);
  const glareY = useTransform(pointerY, (value) => `${value * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${glareX} ${glareY}, rgba(255, 255, 255, 0.12), transparent 55%)`;

  // Touch devices: scroll-driven 3D focus - on the full page-animation level only. It
  // measures the card and turns it (with its glass blur) in 3D on every scrolled frame,
  // too heavy for the lighter levels phones use by default; there the card stays still
  const isTouch = useIsTouchDevice();
  const motionLevel = useMotionLevel();
  const touch3d = isTouch && motionLevel === "full";
  const { scrollYProgress } = useScroll({
    target: touch3d ? cardRef : undefined,
    offset: ["start end", "end start"],
  });
  const scrollProgress = useSpring(scrollYProgress, SPRING);
  const touchRotateX = useTransform(scrollProgress, [0, 0.5, 1], [22, 0, -22]);
  const touchScale = useTransform(
    scrollProgress,
    [0.1, 0.4, 0.6, 0.9],
    [0.9, 1.04, 1.04, 0.9],
  );
  const touchOpacity = useTransform(
    scrollProgress,
    [0.1, 0.38, 0.62, 0.9],
    [0.5, 1, 1, 0.5],
  );
  const touchGlareOpacity = useTransform(
    scrollProgress,
    [0.3, 0.5, 0.7],
    [0, 1, 0],
  );
  const touchGlareY = useTransform(
    scrollProgress,
    (value) => `${value * 100}%`,
  );
  const touchGlare = useMotionTemplate`radial-gradient(circle at 50% ${touchGlareY}, rgba(255, 255, 255, 0.1), transparent 60%)`;

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== "mouse" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    pointerX.set((event.clientX - rect.left) / rect.width);
    pointerY.set((event.clientY - rect.top) / rect.height);
  };

  const resetTilt = (): void => {
    pointerX.set(0.5);
    pointerY.set(0.5);
  };

  return (
    <motion.article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={(event) =>
        event.pointerType === "mouse" && onHoverStart?.()
      }
      onPointerLeave={() => {
        resetTilt();
        onHoverEnd?.();
      }}
      animate={isTouch ? undefined : STATE_ANIMATION[state]}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      style={
        touch3d
          ? {
              rotateX: touchRotateX,
              scale: touchScale,
              opacity: touchOpacity,
              transformStyle: "preserve-3d",
            }
          : isTouch
            ? { rotateX: 0, scale: 1, opacity: 1 }
            : { rotateX, rotateY, transformStyle: "preserve-3d" }
      }
      className={`card-gradient relative flex flex-col items-center justify-center gap-[16px] w-full h-full min-h-[200px] 2xl:min-h-[250px] 4xl:min-h-[320px] 5xl:min-h-[420px] p-[24px] 2xl:p-[28px] 4xl:p-[36px] 5xl:p-[48px] rounded-[16px] text-center ${
        state === "active"
          ? "shadow-[0_12px_28px_-22px_rgba(139,92,246,0.35)]"
          : ""
      }`}
    >
      {/* Light glare following the cursor */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[16px] transition-opacity duration-300"
        style={
          touch3d
            ? { background: touchGlare, opacity: touchGlareOpacity }
            : isTouch
              ? { opacity: 0 }
              : { background: glare, opacity: state === "active" ? 1 : 0 }
        }
      />

      {/* Content floats slightly above the card surface (3D depth) */}
      <div
        aria-hidden="true"
        className={`flex items-center justify-center size-[50px] 4xl:size-[64px] 5xl:size-[80px] rounded-full [transform:translateZ(30px)] ${cardAccentStyles[accent]}`}
      >
        <Icon
          className="size-[24px] 4xl:size-[30px] 5xl:size-[38px]"
          strokeWidth={1.75}
        />
      </div>
      <h3 className="font-neue-montreal-bold text-white text-[18px] leading-[26px] 2xl:text-[20px] 2xl:leading-[28px] 4xl:text-[26px] 4xl:leading-[34px] 5xl:text-[32px] 5xl:leading-[40px] [transform:translateZ(20px)]">
        {title}
      </h3>
      <p className="font-manrope-regular text-slate-300 text-[14px] leading-[22px] lg:text-[16px] lg:leading-[26px] 4xl:text-[22px] 4xl:leading-[30px] 5xl:text-[28px] 5xl:leading-[38px] tracking-[0.02em] max-w-[235px] 4xl:max-w-[320px] 5xl:max-w-[420px] [transform:translateZ(12px)]">
        {description}
      </p>
    </motion.article>
  );
};

export default Card;
