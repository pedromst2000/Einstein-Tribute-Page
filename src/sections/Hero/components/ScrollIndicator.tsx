import React from "react";
import { useTranslation } from "react-i18next";
import { handleSectionLink } from "../../../utils/scrollToSection";

const ScrollIndicator: React.FC = () => {
  const { t } = useTranslation();

  return (
    <a
      href="#bio"
      onClick={handleSectionLink("bio")}
      aria-label={t("hero.scroll")}
      className="flex justify-center p-[6px] rounded-full"
    >
      <div
        className="scroll-indicator-container xs:w-[20px] xs:h-[32px] sm:w-[20px] sm:h-[32px] md-sm:w-[20px] md-sm:h-[32px] sm-lg:w-[20px] sm-lg:h-[32px] sm-md:w-[20px] sm-md:h-[32px] md-lg:w-[20px] md-lg:h-[32px] lg:w-[20px] lg:h-[32px] xl:w-[20px] xl:h-[32px] 2xl:w-[20px] 2xl:h-[36px] 3xl:w-[20px] 3xl:h-[36px] 4xl:w-[26px] 4xl:h-[44px] 4xl-5xl:w-[36px] 4xl-5xl:h-[64px] 5xl:w-[36px] 5xl:h-[64px] border-2 border-violet-600 rounded-[60px]"
        style={{
          boxShadow: "0 4px 7px 0 rgba(139, 92, 246, 0.6)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div className="scroll-indicator-circle xs:w-[6px] xs:h-[6px] sm:w-[6px] sm:h-[6px] md-sm:w-[6px] md-sm:h-[6px] sm-lg:w-[6px] sm-lg:h-[6px] sm-md:w-[6px] sm-md:h-[6px] md-lg:w-[6px] md-lg:h-[6px] lg:w-[6px] lg:h-[6px] xl:w-[6px] xl:h-[6px] 2xl:w-[6px] 2xl:h-[6px] 3xl:w-[6px] 3xl:h-[6px] 4xl:w-[7px] 4xl:h-[7px] 4xl-5xl:w-[12px] 4xl-5xl:h-[12px] 5xl:w-[12px] 5xl:h-[12px] bg-violet-400 rounded-full" />
      </div>
    </a>
  );
};

export default ScrollIndicator;
