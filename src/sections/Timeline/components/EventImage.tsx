import React from "react";
import type { Accent } from "../../../types/timeline";
import { accentStyles } from "../../../types/timeline";

type EventImageProps = {
  src: string;
  /** Half-size copy of the photo */
  smallSrc: string;
  alt: string;
  accent: Accent;
};

const EventImage: React.FC<EventImageProps> = ({
  src,
  smallSrc,
  alt,
  accent,
}) => {
  const styles = accentStyles[accent];

  return (
    <div
      className={`group relative w-[100px] h-[107px] sm-md:w-[120px] sm-md:h-[129px] 2xl:w-[140px] 2xl:h-[150px] 4xl:w-[190px] 4xl:h-[204px] 5xl:w-[260px] 5xl:h-[279px] transition-[filter,translate] duration-500 hover:-translate-y-1 ${styles.imageShadow}`}
    >
      <div className="absolute inset-0 overflow-hidden rounded-[16px] bg-slate-900/60">
        <img
          src={src}
          // A light copy for the usual sizes; the full one for large or high-density screens
          srcSet={`${smallSrc} 150w, ${src} 300w`}
          sizes="(min-width: 3840px) 260px, (min-width: 2560px) 190px, (min-width: 1440px) 140px, (min-width: 768px) 120px, 100px"
          alt={alt}
          width={140}
          height={150}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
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
