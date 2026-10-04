import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../i18n";

type SeoOptions = {
  description?: string;
  /** 404 page: keep it out of search results */
  noIndex?: boolean;
};

const setMeta = (selector: string, content: string): void => {
  document.querySelector(selector)?.setAttribute("content", content);
};

/**
 * Keeps the SEO tags in sync with the current language: title, description,
 * canonical URL (/en, /pt, …), Open Graph / Twitter texts and locale, and robots
 */
export const useDocumentTitle = (
  title: string,
  { description, noIndex = false }: SeoOptions = {},
): void => {
  const { i18n } = useTranslation();
  const language = i18n.language;

  useEffect(() => {
    document.title = title;
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[name="twitter:title"]', title);
    if (description) {
      setMeta('meta[name="description"]', description);
      setMeta('meta[property="og:description"]', description);
      setMeta('meta[name="twitter:description"]', description);
    }

    const locale = LANGUAGES.find(({ code }) => code === language)?.locale;
    if (locale) setMeta('meta[property="og:locale"]', locale);

    // Canonical / og:url point to this language's page on the production domain
    const canonical = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (canonical) {
      const url = new URL(canonical.href);
      url.pathname = `/${language}`;
      canonical.href = url.href;
      setMeta('meta[property="og:url"]', url.href);
    }

    setMeta(
      'meta[name="robots"]',
      noIndex ? "noindex, follow" : "index, follow, max-image-preview:large",
    );
  }, [title, description, noIndex, language]);
};
