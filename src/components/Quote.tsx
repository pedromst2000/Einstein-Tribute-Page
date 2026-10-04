import React, { useRef } from "react";
import { motion, useInView } from "motion/react";
import Typewriter from "typewriter-effect";
import type { QuoteProps } from "../types/quote";
import { variantResponsiveStyles, variantWidthStyles } from "../types/quote";
import { useAppReady } from "../hooks/useAppReady";

interface TypewriterInstance {
  typeString(str: string): TypewriterInstance;
  start(): TypewriterInstance;
}

const Quote: React.FC<QuoteProps> = ({ content, variant }) => {
  const responsiveClasses: string = variantResponsiveStyles[variant];
  const widthClasses: string = variantWidthStyles[variant];
  const contentWithQuotes: string = `“ ${content} ”`;

  const containerRef = useRef<HTMLDivElement>(null);
  // Not "once": leaving the viewport resets the quote, coming back types it again
  const isInView = useInView(containerRef, { amount: 0.6 });
  const isAppReady = useAppReady();
  // Wait for the loader to fade out before typing
  const shouldType = isInView && isAppReady;

  return (
    <motion.div
      ref={containerRef}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      initial={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
      className={`${responsiveClasses} ${widthClasses} relative font-cormorant-garamond-light-italic text-white text-center capitalize`}
    >
      {/* Full text: reserves the final height (no layout shift) and is read by screen readers / crawlers */}
      <p className="invisible" aria-hidden="true">
        {contentWithQuotes}
      </p>
      <span className="sr-only">{contentWithQuotes}</span>

      <div className="absolute inset-0" aria-hidden="true">
        {/* Remounting (key) restarts the typing on every entry and on language change */}
        <Typewriter
          key={`${contentWithQuotes}-${shouldType}`}
          onInit={(typewriter: TypewriterInstance) => {
            typewriter.typeString(contentWithQuotes);
            if (shouldType) typewriter.start();
          }}
          options={{
            delay: 60,
            cursor: "|",
            autoStart: false,
          }}
        />
      </div>
    </motion.div>
  );
};

export default Quote;
