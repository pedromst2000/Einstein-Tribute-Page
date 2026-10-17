import React, { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "motion/react";
import Home from "./pages/Home/Index";
import Preloader from "./components/Preloader";
import LanguageRoute from "./components/LanguageRoute";
import ConnectionNotice from "./components/ConnectionNotice";
import { DEFAULT_LANGUAGE } from "./i18n";
import { useMotionLevel } from "./hooks/useMotionLevel";
import { useSoundUnlock } from "./hooks/useSoundUnlock";

// The 404 page is rarely visited: load it on demand to keep the main bundle smaller
const NotFound = lazy(() => import("./pages/NotFound/Index"));

const notFound = (
  <Suspense fallback={null}>
    <NotFound />
  </Suspense>
);

const App: React.FC = () => {
  // Page animations off (graphics settings): looping decorations stand still too
  const motionLevel = useMotionLevel();
  // The sound of the universe on every page, from the loading screen on
  useSoundUnlock();

  return (
    <Preloader>
      <ConnectionNotice />
      <MotionConfig reducedMotion={motionLevel === "off" ? "always" : "user"}>
        <Routes>
          {/* "/" → "/en" (English is the default language) */}
          <Route
            path="/"
            element={<Navigate to={`/${DEFAULT_LANGUAGE}`} replace />}
          />
          <Route
            path="/:lang"
            element={
              <LanguageRoute fallback={notFound}>
                <Home />
              </LanguageRoute>
            }
          />
          <Route path="*" element={notFound} />
        </Routes>
      </MotionConfig>
    </Preloader>
  );
};

export default App;
