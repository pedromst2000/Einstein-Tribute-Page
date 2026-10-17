import React from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import StarField from "../../components/StarField";
import Display from "../../components/Display";
import SectionTitle from "../../components/SectionTitle";
import Text from "../../components/Text";
import Cta from "../../components/Cta";
import System from "../../components/System";
import LanguageSelector from "../../sections/Header/components/LanguageSelector";
import SoundControl from "../../components/SoundControl";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

const fadeIn = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: "easeOut" as const },
});

const NotFound: React.FC = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("meta.notFoundTitle"), { noIndex: true });

  return (
    <div className="relative min-h-screen universe-radial overflow-hidden">
      <StarField />
      <div className="absolute top-[16px] right-[16px] sm-md:top-[24px] sm-md:right-[32px] z-20 flex items-center gap-[8px] sm-md:gap-[10px]">
        <SoundControl placement="header" />
        <LanguageSelector syncUrl={false} />
      </div>
      <main className="relative z-10 flex flex-col items-center justify-center min-h-screen px-[16px] py-[48px] text-center">
        <motion.div {...fadeIn(0)}>
          <Display as="p" content="404" variant="tertiary" />
        </motion.div>

        <motion.div {...fadeIn(0.15)} className="mt-[24px] 4xl:mt-[36px]">
          <SectionTitle
            as="h1"
            whitePart={t("notFound.titleWhite")}
            coloredPart={t("notFound.titleColored")}
            variant="main"
            colorItalic="text-amber-400"
          />
        </motion.div>

        <motion.div
          {...fadeIn(0.3)}
          className="mt-[48px] 2xl:mt-[100px] 4xl:mt-[130px]"
        >
          <Text
            variant="body1"
            color="text-white"
            className="max-w-[300px] sm-md:max-w-none tracking-[0.02em]"
          >
            {t("notFound.text")}
          </Text>
        </motion.div>

        <motion.div
          {...fadeIn(0.45)}
          className="mt-[48px] 2xl:mt-[100px] 4xl:mt-[130px]"
        >
          <Cta to="/" label={t("notFound.cta")} sound="home" />
        </motion.div>

        <motion.div
          {...fadeIn(0.6)}
          className="mt-[64px] 2xl:mt-[110px] 4xl:mt-[140px]"
        >
          <System
            label={t("epilogue.system")}
            className="w-[120px] 2xl:w-[170px] 4xl:w-[230px] 5xl:w-[300px]"
          />
        </motion.div>
      </main>
    </div>
  );
};

export default NotFound;
