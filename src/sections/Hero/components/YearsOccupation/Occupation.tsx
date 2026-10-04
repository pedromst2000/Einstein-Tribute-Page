import React from "react";
import { useTranslation } from "react-i18next";

const Occupation: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div>
      <p className="font-manrope-medium text-blue-400 text-[12px] xs:text-[12px] sm:text-[13px] md-sm:text-[14px] sm-lg:text-[15px] sm-md:text-[15px] md-lg:text-[16px] lg:text-[16px] xl:text-[17px] 2xl:text-[16px] 3xl:text-[16px] 4xl:text-[28px] 4xl-5xl:text-[32px] 5xl:text-[38px] leading-[20px] xs:leading-[20px] sm:leading-[22px] md-sm:leading-[24px] sm-lg:leading-[26px] sm-md:leading-[26px] md-lg:leading-[26px] lg:leading-[28px] xl:leading-[28px] 2xl:leading-[28px] 3xl:leading-[28px] 4xl:leading-[42px] 4xl-5xl:leading-[48px] 5xl:leading-[56px] tracking-[5%] uppercase">
        {t("hero.occupation")}
      </p>
    </div>
  );
};

export default Occupation;
