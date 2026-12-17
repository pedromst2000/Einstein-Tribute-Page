import type { RefObject } from "react";
import { useMotionLevel } from "./useMotionLevel";
import {
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";

type BlackHoleOptions = {
  /** Delays the entrance slightly (0, 1, 2…): siblings appear one by one */
  order?: number;
  /** Starting offset of the entrance (px) */
  from?: { x?: number; y?: number };
  /** 3D entrance: the element swings up from this angle (degrees, around the X axis) */
  tilt?: number;
};

type Value<T> = MotionValue<T> | T;

export type BlackHoleStyle = {
  opacity: Value<number>;
  x: Value<number>;
  y: Value<number>;
  scaleX: Value<number>;
  scaleY: Value<number>;
  rotate: Value<number>;
  filter: Value<string>;
  rotateX?: Value<number>;
  transformPerspective?: number;
};

/**
 * Neutral values: switching to a lighter level must reset what the full animation left
 * on the element (Motion does not clear a style that is simply no longer passed)
 */
const STILL = { scaleX: 1, scaleY: 1, rotate: 0, filter: "none", rotateX: 0 };

const SPRING = { stiffness: 140, damping: 26, restDelta: 0.001 };

/**
 * Scroll-linked "black hole" reveal, reversible:
 * scrolling down, the element emerges out of the singularity (fade + un-blur) and then
 * stays in place; scrolling back up, it is pulled into the black hole again as it leaves
 * through the bottom of the viewport - squeezed, stretched, twisted and blurred.
 */
export const useBlackHoleScroll = (
  ref: RefObject<HTMLElement | null>,
  { order = 0, from = { y: 40 }, tilt = 0 }: BlackHoleOptions = {},
): BlackHoleStyle => {
  const start = 98 - order * 6;
  // Graphics settings: only the full level is scroll-linked. Tracking an element costs a
  // measure of its position on every scrolled frame (dozens of them on the page): the
  // lighter levels track nothing (the page scroll alone, never read) and their consumers
  // use a one-shot reveal when the element comes into view instead (ScrollReveal)
  const motion = useMotionLevel();
  const { scrollYProgress } = useScroll({
    target: motion === "full" ? ref : undefined,
    offset: [`start ${start}%`, `start ${start - 24}%`],
  });
  const entered = useSpring(scrollYProgress, SPRING);

  // 0 = in place, 1 = swallowed by the black hole
  const opacity = useTransform(entered, [0, 0.85], [0, 1]);
  const x = useTransform(entered, [0, 1], [from.x ?? 0, 0]);
  const y = useTransform(entered, [0, 1], [from.y ?? 0, 0]);
  // Spaghettification: squeezed sideways, stretched towards the singularity
  const scaleX = useTransform(entered, [0, 1], [0.45, 1]);
  const scaleY = useTransform(entered, [0, 1], [0.8, 1]);
  const rotate = useTransform(entered, [0, 1], [8, 0]);
  // No filter at rest (keeps scrolling cheap once the element is in place)
  const filter = useTransform(entered, (value) =>
    value > 0.995 ? "none" : `blur(${((1 - value) * 6).toFixed(2)}px)`,
  );

  const rotateX = useTransform(entered, [0, 1], [tilt, 0]);
  // "reduced" and "off": nothing scroll-linked here (see above)
  if (motion !== "full") return { ...STILL, opacity: 1, x: 0, y: 0 };
  const style = { opacity, x, y, scaleX, scaleY, rotate, filter };

  // Perspective only when there is a 3D entrance (no permanent transform otherwise)
  return tilt ? { ...style, rotateX, transformPerspective: 900 } : style;
};
