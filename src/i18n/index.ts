import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";

/**
 * Languages offered in the header selector (the URL path selects them: /en, /es, /pt, /fr, /de, /it)
 */
export const LANGUAGES = [
  { code: "en", label: "English", locale: "en_GB" },
  { code: "es", label: "Español", locale: "es_ES" },
  { code: "pt", label: "Português", locale: "pt_PT" },
  { code: "fr", label: "Français", locale: "fr_FR" },
  { code: "de", label: "Deutsch", locale: "de_DE" },
  { code: "it", label: "Italiano", locale: "it_IT" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export const isLanguageCode = (
  value: string | undefined,
): value is LanguageCode =>
  LANGUAGES.some((language) => language.code === value);

/**
 * English ships in the main bundle; the other languages are separate chunks,
 * downloaded only when a visitor actually uses them (smaller first load)
 */
const loaders: Record<
  Exclude<LanguageCode, "en">,
  () => Promise<{ default: Record<string, unknown> }>
> = {
  es: () => import("./locales/es.json"),
  pt: () => import("./locales/pt.json"),
  fr: () => import("./locales/fr.json"),
  de: () => import("./locales/de.json"),
  it: () => import("./locales/it.json"),
};

const loadLanguage = async (code: LanguageCode): Promise<void> => {
  if (code === "en" || i18n.hasResourceBundle(code, "translation")) return;
  const { default: translation } = await loaders[code]();
  i18n.addResourceBundle(code, "translation", translation);
};

/** Downloads the language (if needed) and switches to it */
export const changeLanguage = async (code: LanguageCode): Promise<void> => {
  await loadLanguage(code);
  await i18n.changeLanguage(code);
};

/** Language from the first URL segment ("/pt" → "pt"), falling back to English */
const languageFromPath = (): LanguageCode => {
  const segment = window.location.pathname.split("/")[1];
  return isLanguageCode(segment) ? segment : DEFAULT_LANGUAGE;
};

// Keep <html lang> in sync for screen readers and SEO
const syncHtmlLang = (language: string): void => {
  document.documentElement.lang = language;
};

/** Resolves once the language from the URL is ready: no flash of English on /pt, /es, … */
export const i18nReady: Promise<void> = (async () => {
  const initial = languageFromPath();
  await i18n.use(initReactI18next).init({
    resources: { en: { translation: en } },
    partialBundledLanguages: true,
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: LANGUAGES.map((language) => language.code),
    interpolation: { escapeValue: false }, // React already escapes
  });
  syncHtmlLang(i18n.language);
  i18n.on("languageChanged", syncHtmlLang);
  if (initial !== DEFAULT_LANGUAGE) await changeLanguage(initial);
})();

export default i18n;
