import React from "react";
import { Link } from "react-router-dom";
import { cosmicSound, type SoundEffect } from "../utils/cosmos/sound";

type CtaProps = {
  to: string;
  label: string;
  /** Sound effect of the click */
  sound?: SoundEffect;
};

/**
 * Default: violet outline + amber label · Hover: cosmic gradient fill (Variant2)
 */
const Cta: React.FC<CtaProps> = ({ to, label, sound = "click" }) => {
  return (
    <Link
      to={to}
      onClick={() => cosmicSound.play(sound)}
      className="cta group relative flex items-center justify-center w-[188px] h-[50px] 4xl:w-[250px] 4xl:h-[66px] 5xl:w-[320px] 5xl:h-[84px] rounded-[16px] border border-violet-600 overflow-hidden transition-[border-color,box-shadow] duration-300 hover:border-transparent hover:shadow-[0_0_24px_-4px_rgba(139,92,246,0.8)]"
    >
      <span
        aria-hidden="true"
        className="cta-gradient absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
      />
      <span className="relative font-neue-montreal-bold text-[16px] leading-[26px] 4xl:text-[22px] 5xl:text-[28px] tracking-[0.05em] text-amber-300 transition-colors duration-300 group-hover:text-[#fff8e6] group-focus-visible:text-[#fff8e6]">
        {label}
      </span>
    </Link>
  );
};

export default Cta;
