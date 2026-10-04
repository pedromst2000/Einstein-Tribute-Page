import React from "react";
import { useTranslation } from "react-i18next";
import System from "../../components/System";
import Quote from "../../components/Quote";
import Display from "../../components/Display";
import ScrollReveal from "../../components/ScrollReveal";

const Epilogue: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center py-[60px] sm-md:py-[80px] 2xl:py-[140px] 4xl:py-[170px] 5xl:py-[200px] gap-[56px] 2xl:gap-[72px] 4xl:gap-[96px] 5xl:gap-[120px]">
      <h2 className="sr-only">{t("epilogue.title")}</h2>

      <div className="flex flex-col items-center w-full gap-[56px] 2xl:gap-[90px] 4xl:gap-[120px] 5xl:gap-[150px]">
        {/* Solar system: 3 atoms in translation around the white sun */}
        <ScrollReveal from={{ y: 50 }}>
          <System
            label={t("epilogue.system")}
            className="w-[180px] sm-md:w-[220px] 2xl:w-[263px] 4xl:w-[360px] 5xl:w-[480px]"
          />
        </ScrollReveal>

        {/* Final quote (types again every time it enters the viewport) + author */}
        <figure className="flex flex-col items-center w-full gap-[20px] 2xl:gap-[28px] 4xl:gap-[36px]">
          <Quote content={t("epilogue.quote")} variant="secondary" />
          <ScrollReveal from={{ y: 16 }}>
            <figcaption className="flex items-center gap-[5px] 4xl:gap-[8px]">
              <span
                aria-hidden="true"
                className="cosmic-line-horizontal block h-px w-[48px] 4xl:w-[64px] 5xl:w-[88px] rounded-[16px]"
              />
              <span className="font-manrope-light text-slate-300 text-[12px] leading-[20px] 2xl:text-[14px] 4xl:text-[18px] 4xl:leading-[26px] 5xl:text-[24px] 5xl:leading-[32px] tracking-[0.04em] capitalize">
                {t("epilogue.author")}
              </span>
            </figcaption>
          </ScrollReveal>
        </figure>
      </div>

      {/* Final note with gradient text (wrapper shrinks to the text so the whole gradient is visible) */}
      <ScrollReveal from={{ y: 24 }} className="max-w-full">
        <Display
          as="p"
          content={t("epilogue.note")}
          variant="secondary"
          className="uppercase"
        />
      </ScrollReveal>
    </div>
  );
};

export default Epilogue;
