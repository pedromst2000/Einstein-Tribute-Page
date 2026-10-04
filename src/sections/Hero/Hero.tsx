import React from "react";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import Avatar from "./components/Avatar";
import EinsteinIdentity from "./components/EinsteinIdentity";
import ScrollIndicator from "./components/ScrollIndicator";
import Quote from "../../components/Quote";
import Icon from "../../components/Icon";

const Hero: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center min-h-svh pt-[96px] pb-[35px] sm-md:pt-[110px] lg:pt-[120px] 2xl:pt-[130px] 4xl:pt-[170px] 5xl:pt-[210px] sm-md:pb-[52px] 2xl:pb-[76px] 4xl:pb-[80px] 5xl:pb-[95px] gap-[20px] xs:gap-[20px] sm:gap-[24px] md-sm:gap-[28px] sm-lg:gap-[32px] sm-md:gap-[36px] md-lg:gap-[40px] lg:gap-[44px] xl:gap-[48px] 2xl:gap-[52px] 3xl:gap-[52px] 4xl:gap-[58px] 4xl-5xl:gap-[64px] 5xl:gap-[70px]">
      <Avatar />
      <EinsteinIdentity />
      <Icon
        type="lucide-icon-svg"
        icon={Sparkles}
        size={20}
        color="#F59E0B"
        strokeWidth={2}
        responsiveClassName="xs:scale-75 sm:scale-75 md-sm:scale-75 sm-lg:scale-90 sm-md:scale-95 md-lg:scale-100 lg:scale-100 xl:scale-100 2xl:scale-100 3xl:scale-100 4xl:scale-120 4xl-5xl:scale-150 5xl:scale-170 transition-transform duration-200"
      />
      <Quote content={t("hero.quote")} variant="main" />
      <ScrollIndicator />
    </div>
  );
};

export default Hero;
