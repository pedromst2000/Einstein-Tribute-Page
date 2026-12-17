import React, { useRef } from "react";
import { motion } from "motion/react";
import { useBlackHoleScroll } from "../hooks/useBlackHoleScroll";
import { useMotionLevel } from "../hooks/useMotionLevel";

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
 * Graphics settings: "reduced" fades and slides in once, when the element comes into view
 * (an IntersectionObserver - nothing measured while scrolling, light for phones); "off"
 * shows it in place.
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
  const motionLevel = useMotionLevel();

  if (motionLevel === "reduced")
    return (
      <motion.div
        ref={ref}
        className={className}
        // Clears what the full level may have left (switched in the graphics settings)
        style={{ scaleX: 1, scaleY: 1, rotate: 0, rotateX: 0, filter: "none" }}
        initial={{ opacity: 0, x: from.x ?? 0, y: from.y ?? 0 }}
        whileInView={{ opacity: 1, x: 0, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -8% 0px" }}
        transition={{ duration: 0.6, delay: order * 0.08, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    );

  return (
    <motion.div ref={ref} style={style} className={className}>
      {children}
    </motion.div>
  );
};

export default ScrollReveal;
