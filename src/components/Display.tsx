import React from "react";
import type { DisplayProps, DisplayVariant } from "../types/display";
import { variantResponsiveStyles } from "../types/display";

// Full class names (not built from a template): the build can rename them
const gradientClasses: Record<DisplayVariant, string> = {
  main: "display-main-gradient",
  secondary: "display-secondary-gradient",
  tertiary: "display-tertiary-gradient",
};

const Display: React.FC<DisplayProps> = ({
  content,
  variant,
  as: Tag = "h1",
  className = "",
}) => {
  const responsiveClasses: string = variantResponsiveStyles[variant];
  const gradientClass: string = gradientClasses[variant];

  return (
    <Tag
      className={`${gradientClass} ${responsiveClasses} font-clash-display-semibold text-center w-full block px-2 2xs:px-3 xs:px-4 ${className}`}
    >
      {content}
    </Tag>
  );
};

export default Display;
