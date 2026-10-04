import React from "react";
import type { DisplayProps } from "../types/display";
import { variantResponsiveStyles } from "../types/display";

const Display: React.FC<DisplayProps> = ({
  content,
  variant,
  as: Tag = "h1",
  className = "",
}) => {
  const responsiveClasses: string = variantResponsiveStyles[variant];
  const gradientClass: string = `display-${variant}-gradient`;

  return (
    <Tag
      className={`${gradientClass} ${responsiveClasses} font-clash-display-semibold text-center w-full block px-2 2xs:px-3 xs:px-4 ${className}`}
    >
      {content}
    </Tag>
  );
};

export default Display;
