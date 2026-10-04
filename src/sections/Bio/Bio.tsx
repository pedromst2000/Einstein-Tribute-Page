import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Award, Brain, Lightbulb, type LucideIcon } from "lucide-react";
import SectionTitle from "../../components/SectionTitle";
import Text from "../../components/Text";
import Card from "../../components/Card";
import ScrollReveal from "../../components/ScrollReveal";
import type { CardAccent, CardState } from "../../types/card";

const CARDS: { key: string; icon: LucideIcon; accent: CardAccent }[] = [
  { key: "thinker", icon: Brain, accent: "violet" },
  { key: "genius", icon: Lightbulb, accent: "blue" },
  { key: "nobel", icon: Award, accent: "amber" },
];

const Bio: React.FC = () => {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState<number | null>(null);

  const stateOf = (index: number): CardState => {
    if (hovered === null) return "idle";
    return hovered === index ? "active" : "dimmed";
  };

  return (
    <div className="flex flex-col items-center justify-center py-[35px] xs:py-[35px] sm:py-[42px] md-sm:py-[46px] sm-lg:py-[50px] sm-md:py-[52px] md-lg:py-[54px] lg:py-[60px] xl:py-[68px] 2xl:py-[76px] 3xl:py-[76px] 4xl:py-[80px] 4xl-5xl:py-[90px] 5xl:py-[95px] gap-[20px] xs:gap-[20px] sm:gap-[24px] md-sm:gap-[28px] sm-lg:gap-[32px] sm-md:gap-[36px] md-lg:gap-[40px] lg:gap-[44px] xl:gap-[48px] 2xl:gap-[52px] 3xl:gap-[52px] 4xl:gap-[58px] 4xl-5xl:gap-[64px] 5xl:gap-[70px]">
      <ScrollReveal>
        <SectionTitle
          whitePart={t("bio.titleWhite")}
          coloredPart={t("bio.titleColored")}
          variant="main"
          colorItalic="text-amber-500"
        />
      </ScrollReveal>
      <ScrollReveal order={1}>
        <Text
          variant="body1"
          fontWeight="light"
          color="text-white"
          className="text-center w-[250px] xs:w-[259px] sm:text-center sm:w-[290px] md-sm:w-[340px] sm-lg:w-[400px] sm-md:w-[450px] md-lg:w-[500px] lg:w-[580px] xl:w-[700px] 2xl:w-[824px] 3xl:w-[824px] 4xl:w-[950px] 4xl-5xl:w-[1000px] 5xl:w-[1200px]"
        >
          {t("bio.intro")}
        </Text>
      </ScrollReveal>

      {/* Cards: stacked on phones, 3 columns from tablets (Figma) */}
      <div className="grid grid-cols-1 sm-md:grid-cols-3 w-full gap-[16px] sm-md:gap-[20px] lg:gap-[28px] 4xl:gap-[40px] 5xl:gap-[56px] sm-md:mt-[8px] 2xl:mt-[28px]">
        {CARDS.map(({ key, icon, accent }, index) => (
          <ScrollReveal
            key={key}
            order={index}
            from={{ y: 70 }}
            tilt={32}
            className="flex [perspective:1000px]"
          >
            <Card
              icon={icon}
              accent={accent}
              title={t(`bio.cards.${key}.title`)}
              description={t(`bio.cards.${key}.description`)}
              state={stateOf(index)}
              onHoverStart={() => setHovered(index)}
              onHoverEnd={() => setHovered(null)}
            />
          </ScrollReveal>
        ))}
      </div>
    </div>
  );
};

export default Bio;
