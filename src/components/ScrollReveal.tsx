import React, { useRef } from "react";
import { motion } from "motion/react";
import { useBlackHoleScroll } from "../hooks/useBlackHoleScroll";

type ScrollRevealProps = {
  children: React.ReactNode;
  className?: string;
  /** Starting offset of the entrance (the element animates from here to its natural place) */
  from?: { x?: number; y?: number };
  /** Delays the reveal slightly (0, 1, 2…) so siblings appear one by one */
  order?: number;
  /** 3D entrance angle (degrees): the element swings up into place */
  tilt?: number;
};

/**
 * ScrollReveal Component
 * Scroll-linked (scrubbed) reveal: scrolling down, the element emerges with a fade and stays;
 * scrolling back up, it is sucked into a black hole as it leaves through the bottom.
 */
const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className = "",
  from = { y: 40 },
  order = 0,
  tilt = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const style = useBlackHoleScroll(ref, { order, from, tilt });

  return (
    <motion.div ref={ref} style={style} className={className}>
      {children}
    </motion.div>
  );
};

export default ScrollReveal;
