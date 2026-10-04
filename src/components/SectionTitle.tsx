import React from "react";
import type { SectionTitleProps } from "../types/sectionTitle";
import { variantResponsiveStyles } from "../types/sectionTitle";

const SectionTitle: React.FC<SectionTitleProps> = ({
  whitePart,
  coloredPart,
  variant,
  colorItalic,
  as: Tag = "h2",
}) => {
  const responsiveClasses: string = variantResponsiveStyles[variant];

  return (
    <div className="flex flex-col items-center gap-3 md-sm:gap-4">
      {/* Main Title Container */}
      <Tag
        className={`font-neue-montreal-bold text-white text-center ${responsiveClasses}`}
      >
        {/* White Part */}
        <span className="font-neue-montreal-bold">{whitePart}</span>{" "}
        {/* Colored/Italic Part */}
        <span
          className={`${colorItalic} font-neue-montreal-bold-italic italic whitespace-nowrap`}
        >
          {coloredPart}
        </span>
      </Tag>
      {/* Decorative Line with Gradient */}
      <div className="section-title-divider h-0.5 rounded-2xl" />
    </div>
  );
};

export default SectionTitle;
