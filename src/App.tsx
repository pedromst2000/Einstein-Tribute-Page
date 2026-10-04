import React, { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Home from "./pages/Home/Index";
import Preloader from "./components/Preloader";
import LanguageRoute from "./components/LanguageRoute";
import { DEFAULT_LANGUAGE } from "./i18n";

// The 404 page is rarely visited: load it on demand to keep the main bundle smaller
const NotFound = lazy(() => import("./pages/NotFound/Index"));

const notFound = (
  <Suspense fallback={null}>
    <NotFound />
  </Suspense>
);

const App: React.FC = () => {
  return (
    <Preloader>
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
    </Preloader>
  );
};

export default App;
