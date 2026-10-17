import React, { Suspense, lazy } from "react";
import { useTranslation } from "react-i18next";
import StarField from "../../components/StarField";
import CosmosCornerControls from "../../components/CosmosCornerControls";
import CosmosLandscapeBar from "../../components/CosmosLandscapeBar";
import Header from "../../sections/Header/Header";
import Hero from "../../sections/Hero/Hero";
import Bio from "../../sections/Bio/Bio";
import Footer from "../../sections/Footer/Footer";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useIdleMount } from "../../hooks/useIdleMount";
import { FRAME, PAGE_GUTTER } from "../../utils/layout";

// Below-the-fold sections load as separate chunks: the hero renders first (faster LCP,
// shorter main-thread tasks) and the rest streams in right after
const Timeline = lazy(() => import("../../sections/Timeline/Timeline"));
const Papers = lazy(() => import("../../sections/Papers/Papers"));
const Documentaries = lazy(
  () => import("../../sections/Documentaries/Documentaries"),
);
const Epilogue = lazy(() => import("../../sections/Epilogue/Epilogue"));

// scroll-mt keeps section titles visible below the fixed header when navigating
const SECTION_CLASSES =
  "scroll-mt-[72px] sm-md:scroll-mt-[84px] 4xl:scroll-mt-[118px]";

const Home: React.FC = () => {
  const { t } = useTranslation();
  useDocumentTitle(t("meta.title"), { description: t("meta.description") });
  // The sections below the fold mount once the first screen is painted (faster start)
  const showRest = useIdleMount();

  return (
    <div className="relative min-h-screen universe-radial overflow-x-hidden">
      <StarField />
      <Header />
      <CosmosCornerControls />
      <CosmosLandscapeBar />
      <main className={`relative z-10 ${PAGE_GUTTER}`}>
        <div className={FRAME}>
          <section
            id="home"
            aria-label={t("nav.home")}
            className={SECTION_CLASSES}
          >
            <Hero />
          </section>
          <section
            id="bio"
            aria-label={t("nav.bio")}
            className={SECTION_CLASSES}
          >
            <Bio />
          </section>
          <section
            id="timeline"
            aria-label={t("nav.timeline")}
            className={SECTION_CLASSES}
          >
            {showRest && (
              <Suspense fallback={null}>
                <Timeline />
              </Suspense>
            )}
          </section>
          <section
            id="papers"
            aria-label={t("nav.papers")}
            className={SECTION_CLASSES}
          >
            {showRest && (
              <Suspense fallback={null}>
                <Papers />
              </Suspense>
            )}
          </section>
          <section
            id="documentaries"
            aria-label={t("nav.documentaries")}
            className={SECTION_CLASSES}
          >
            {showRest && (
              <Suspense fallback={null}>
                <Documentaries />
              </Suspense>
            )}
          </section>
          <section
            id="epilogue"
            aria-label={t("nav.epilogue")}
            className={SECTION_CLASSES}
          >
            {showRest && (
              <Suspense fallback={null}>
                <Epilogue />
              </Suspense>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Home;
