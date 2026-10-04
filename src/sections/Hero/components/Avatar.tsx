import React from "react";

/**
 * Hero portrait (Figma: Avatar) - the LCP element, so it must paint immediately:
 * no opacity entrance and no JS animation. A CSS-only scale-in, a static soft glow
 * and a slowly "breathing" halo (opacity only = cheap, GPU-composited).
 */
const Avatar: React.FC = () => {
  return (
    <div className="relative flex justify-center items-center">
      {/* Halo behind the portrait (radial gradient instead of a costly blur filter) */}
      <div
        aria-hidden="true"
        className="avatar-halo absolute xs:w-[260px] xs:h-[260px] md-sm:w-[290px] md-sm:h-[290px] sm-md:w-[340px] sm-md:h-[340px] lg:w-[360px] lg:h-[360px] 2xl:w-[420px] 2xl:h-[420px] 4xl:w-[580px] 4xl:h-[580px] 4xl-5xl:w-[680px] 4xl-5xl:h-[680px] 5xl:w-[800px] 5xl:h-[800px] rounded-full pointer-events-none"
      />

      {/* Avatar with gradient border */}
      <div className="avatar-in avatar-border-gradient avatar-glow relative xs:w-[145px] xs:h-[145px] sm:w-[145px] sm:h-[145px] md-sm:w-[160px] md-sm:h-[160px] sm-lg:w-[176px] sm-lg:h-[176px] sm-md:w-[192px] sm-md:h-[192px] md-lg:w-[196px] md-lg:h-[196px] lg:w-[210px] lg:h-[210px] xl:w-[226px] xl:h-[226px] 2xl:w-[250px] 2xl:h-[250px] 3xl:w-[250px] 3xl:h-[250px] 4xl:w-[360px] 4xl:h-[360px] 4xl-5xl:w-[420px] 4xl-5xl:h-[420px] 5xl:w-[500px] 5xl:h-[500px] rounded-full p-[3px] sm-md:p-[3.5px] lg:p-[4px] 2xl:p-[5px] 4xl:p-[6px] 4xl-5xl:p-[7px] 5xl:p-[9px]">
        <img
          src="/assets/images/Einstein-Avatar.webp"
          srcSet="/assets/images/Einstein-Avatar-300.webp 300w, /assets/images/Einstein-Avatar.webp 500w"
          sizes="(min-width: 1920px) 420px, (min-width: 1024px) 250px, 160px"
          alt="Portrait of Albert Einstein"
          width={500}
          height={500}
          fetchPriority="high"
          decoding="sync"
          className="w-full h-full rounded-full object-cover brightness-[0.85]"
        />
      </div>
    </div>
  );
};

export default Avatar;
