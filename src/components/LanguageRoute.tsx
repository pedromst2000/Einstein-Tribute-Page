import React, { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { changeLanguage, isLanguageCode } from "../i18n";

type LanguageRouteProps = {
  children: React.ReactNode;
  /** Rendered when the first path segment is not a supported language */
  fallback: React.ReactNode;
};

/**
 * Syncs the language with the URL (/en, /es, /pt, /fr, /de, /it).
 * Unknown languages render the fallback (404 page).
 */
const LanguageRoute: React.FC<LanguageRouteProps> = ({
  children,
  fallback,
}) => {
  const { lang } = useParams();
  const { i18n } = useTranslation();
  const isValid = isLanguageCode(lang);

  useEffect(() => {
    if (isValid && i18n.language !== lang) changeLanguage(lang);
  }, [isValid, lang, i18n]);

  return isValid ? children : fallback;
};

export default LanguageRoute;
