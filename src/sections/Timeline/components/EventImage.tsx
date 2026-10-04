import React from "react";
import type { Accent } from "../../../types/timeline";
import { accentStyles } from "../../../types/timeline";

type EventImageProps = {
  src: string;
  alt: string;
  accent: Accent;
};

/**
 * Event photo (Figma: Image) - accent border, multiply color tint and colored drop shadow.
 * Hover: the tint fades revealing the original photo, with a gentle zoom and stronger glow.
 */
const EventImage: React.FC<EventImageProps> = ({ src, alt, accent }) => {
  const styles = accentStyles[accent];

  return (
    <div
      className={`group relative w-[100px] h-[107px] sm-md:w-[120px] sm-md:h-[129px] 2xl:w-[140px] 2xl:h-[150px] 4xl:w-[190px] 4xl:h-[204px] 5xl:w-[260px] 5xl:h-[279px] transition-[filter,translate] duration-500 hover:-translate-y-1 ${styles.imageShadow}`}
    >
      <div className="absolute inset-0 overflow-hidden rounded-[16px]">
        <img
          src={src}
          alt={alt}
          width={140}
          height={150}
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
        />
      </div>
      <span
        aria-hidden="true"
        className={`absolute inset-0 rounded-[16px] border-[1.3px] mix-blend-multiply transition-opacity duration-500 group-hover:opacity-40 ${styles.imageBorder} ${styles.imageTint}`}
      />
    </div>
  );
};

export default EventImage;
