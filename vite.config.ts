import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const THEME_COLOR = "#02030f";
const LANGUAGES = ["en", "es", "pt", "fr", "de", "it"];
const OG_LOCALES: Record<string, string> = {
  en: "en_GB",
  es: "es_ES",
  pt: "pt_PT",
  fr: "fr_FR",
  de: "de_DE",
  it: "it_IT",
};

/** Original author - kept in every generated file, even if the site is copied */
const AUTHOR = "Pedro Teixeira";
const AUTHOR_URL = "https://github.com/pedromst2000";
const REPOSITORY_URL = "https://github.com/pedromst2000/Einstein-Tribute-Page";
const COPYRIGHT = `© 2026 ${AUTHOR} (@pedromst2000). All rights reserved.`;

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * One prerendered HTML file per language (dist/pt/index.html, …): search engines read the
 * right <html lang>, title, description and canonical URL before any JavaScript runs
 */
const localizedPages = (siteUrl: string): Plugin => ({
  name: "localized-pages",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const index = bundle["index.html"];
    if (!index || index.type !== "asset") return;
    const html = String(index.source);
    for (const lang of LANGUAGES) {
      const { meta } = JSON.parse(
        readFileSync(`src/i18n/locales/${lang}.json`, "utf-8"),
      ) as { meta: { title: string; description: string } };
      const title = escapeHtml(meta.title);
      const description = escapeHtml(meta.description);
      const url = `${siteUrl}/${lang}`;
      const page = html
        .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
        .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
        .replace(
          /(<meta\s+(?:name="(?:description|twitter:description)"|property="og:description")\s+content=")[^"]*"/g,
          `$1${description}"`,
        )
        .replace(
          /(<meta\s+(?:name="twitter:title"|property="og:title")\s+content=")[^"]*"/g,
          `$1${title}"`,
        )
        .replace(
          /(<meta\s+property="og:locale"\s+content=")[^"]*"/,
          `$1${OG_LOCALES[lang]}"`,
        )
        .replace(/(<meta\s+property="og:url"\s+content=")[^"]*"/, `$1${url}"`)
        .replace(/(<link\s+rel="canonical"\s+href=")[^"]*"/, `$1${url}"`)
        .replace(/(<h1 data-seo="heading">)[^<]*/, `$1${title}`)
        .replace(/(<p data-seo="description">)[^<]*/, `$1${description}`);
      this.emitFile({
        type: "asset",
        fileName: `${lang}/index.html`,
        source: page,
      });
    }
  },
});

/**
 * Fills %VITE_SITE_URL% in index.html (canonical, hreflang, social cards, JSON-LD) with the
 * production URL - also when there is no .env (Render builds from the repository, where
 * .env is not committed): Vite alone would leave the placeholder as plain text
 */
const siteUrlInHtml = (siteUrl: string): Plugin => ({
  name: "site-url-in-html",
  transformIndexHtml: {
    order: "pre",
    handler: (html) => html.replaceAll("%VITE_SITE_URL%", siteUrl),
  },
});

/** Copyright banner on top of every (already minified) script: authorship travels with the code */
const authorshipBanner = (): Plugin => ({
  name: "authorship-banner",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const banner = `/*! Einstein Tribute Page | ${COPYRIGHT} | ${REPOSITORY_URL} */\n`;
    for (const output of Object.values(bundle)) {
      if (output.type === "chunk") output.code = banner + output.code;
    }
  },
});

/**
 * Inlines the (small) stylesheet into index.html: no render-blocking CSS request,
 * so the first paint does not wait for an extra round trip
 */
const inlineCss = (): Plugin => ({
  name: "inline-css",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      if (!ctx.bundle) return html;
      for (const [fileName, output] of Object.entries(ctx.bundle)) {
        if (output.type !== "asset" || !fileName.endsWith(".css")) continue;
        const link = new RegExp(
          `<link rel="stylesheet"[^>]*href="/${fileName}"[^>]*>`,
        );
        html = html.replace(
          link,
          () => `<style>${String(output.source)}</style>`,
        );
      }
      return html;
    },
  },
});

/** Generates sitemap.xml, robots.txt, llms.txt, humans.txt and security.txt for the production URL */
const seoFiles = (siteUrl: string): Plugin => ({
  name: "seo-files",
  apply: "build",
  generateBundle() {
    const today = new Date().toISOString().slice(0, 10);
    const alternates = [
      ...LANGUAGES.map(
        (lang) =>
          `    <xhtml:link rel="alternate" hreflang="${lang}" href="${siteUrl}/${lang}"/>`,
      ),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/en"/>`,
    ];
    const sitemap = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
      ...LANGUAGES.flatMap((lang) => [
        "  <url>",
        `    <loc>${siteUrl}/${lang}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        ...alternates,
        "  </url>",
      ]),
      "</urlset>",
      "",
    ];
    const robots = [
      "User-agent: *",
      "Allow: /",
      "",
      `Sitemap: ${siteUrl}/sitemap.xml`,
      "",
    ];
    const llms = [
      "# Albert Einstein — A Tribute",
      "",
      "> An animated tribute to Albert Einstein (1879–1955): biography, a timeline of the milestones that reshaped physics, documentaries and his legacy.",
      "",
      "## Pages",
      "",
      ...LANGUAGES.map(
        (lang) => `- [Einstein tribute (${lang})](${siteUrl}/${lang})`,
      ),
      "",
      "## References",
      "",
      "- [Albert Einstein on Wikipedia](https://en.wikipedia.org/wiki/Albert_Einstein)",
      `- [Source code](${REPOSITORY_URL})`,
      "",
      "## Author",
      "",
      `Designed and developed by ${AUTHOR} (${AUTHOR_URL}). ${COPYRIGHT}`,
      "",
    ];
    // humanstxt.org: who made this website
    const humans = [
      "/* TEAM */",
      `  Designer & developer: ${AUTHOR}`,
      "  Handle: @pedromst2000",
      `  GitHub: ${AUTHOR_URL}`,
      "  LinkedIn: https://www.linkedin.com/in/pedromst2000",
      "",
      "/* SITE */",
      `  Official URL: ${siteUrl}`,
      `  Source: ${REPOSITORY_URL}`,
      `  Copyright: ${COPYRIGHT}`,
      "  Standards: HTML5, CSS3, TypeScript, WebGL",
      "  Components: React, three.js, Motion, i18next, Tailwind CSS, Vite",
      `  Last update: ${today}`,
      "",
    ];
    // RFC 9116: where to report a vulnerability
    const expires = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();
    const security = [
      `Contact: ${REPOSITORY_URL}/security/advisories/new`,
      `Expires: ${expires}`,
      "Preferred-Languages: en, pt",
      `Canonical: ${siteUrl}/.well-known/security.txt`,
      "",
    ];

    // Which commit is live: the deploy workflow waits for it (smoke test)
    const version = [
      JSON.stringify({
        commit:
          process.env.RENDER_GIT_COMMIT ?? process.env.GITHUB_SHA ?? "local",
        builtAt: new Date().toISOString(),
      }),
      "",
    ];

    const files = {
      "sitemap.xml": sitemap,
      "robots.txt": robots,
      "llms.txt": llms,
      "humans.txt": humans,
      ".well-known/security.txt": security,
      "version.json": version,
    };
    for (const [fileName, lines] of Object.entries(files)) {
      this.emitFile({ type: "asset", fileName, source: lines.join("\n") });
    }
  },
});

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Production URL (canonical links, sitemap, social cards) - set VITE_SITE_URL in .env
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const siteUrl = (
    env.VITE_SITE_URL ?? "https://einstein-tribute-page.onrender.com"
  ).replace(/[/]$/, "");

  return {
    plugins: [
      react(),
      tailwindcss(),
      inlineCss(),
      siteUrlInHtml(siteUrl),
      seoFiles(siteUrl),
      localizedPages(siteUrl),
      authorshipBanner(),
      // Installable PWA + offline support (service worker generated by Workbox at build time)
      mode !== "test" &&
        VitePWA({
          registerType: "autoUpdate",
          injectRegister: "script-defer",
          // Also installable while developing (`npm run dev`), not only after `npm run build`
          devOptions: {
            enabled: true,
            type: "module",
            navigateFallback: "index.html",
          },
          manifest: {
            id: "/",
            name: "Albert Einstein — A Tribute",
            short_name: "Einstein",
            description:
              "A tribute to Albert Einstein: his life, the theory of relativity and his legacy.",
            lang: "en",
            start_url: "/en",
            scope: "/",
            display: "standalone",
            orientation: "portrait-primary",
            background_color: THEME_COLOR,
            theme_color: THEME_COLOR,
            categories: ["education", "books"],
            icons: [
              {
                src: "/icons/icon-192.png",
                sizes: "192x192",
                type: "image/png",
              },
              {
                src: "/icons/icon-512.png",
                sizes: "512x512",
                type: "image/png",
              },
              {
                src: "/icons/maskable-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
              },
            ],
          },
          workbox: {
            // No Workbox debug logs in the console (in dev they list every Vite module it does not cache)
            disableDevLogs: true,
            // Precache the app shell: bundles, fonts, images and icons
            globPatterns: ["**/*.{js,css,html,woff2,webp,png,ico,svg}"],
            // SPA routes (/en, /pt, …) work offline
            navigateFallback: "/index.html",
            cleanupOutdatedCaches: true,
            runtimeCaching: [
              {
                // Theme music (public/audio): downloaded on the first zoom, then offline
                urlPattern: /\/audio\/.*\.(?:mp3|ogg|m4a)$/i,
                handler: "CacheFirst",
                options: {
                  cacheName: "theme-music",
                  expiration: { maxEntries: 4 },
                  cacheableResponse: { statuses: [200] },
                },
              },
              {
                // Documentary thumbnails
                urlPattern: /^https:\/\/i\.ytimg\.com\/.*/i,
                handler: "CacheFirst",
                options: {
                  cacheName: "youtube-thumbnails",
                  expiration: {
                    maxEntries: 30,
                    maxAgeSeconds: 60 * 60 * 24 * 30,
                  },
                  cacheableResponse: { statuses: [0, 200] },
                },
              },
            ],
          },
        }),
    ],
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      // All UI tests live in src/test and always end with .test.tsx / .test.ts
      include: ["src/test/**/*.test.{ts,tsx}"],
      css: false,
    },
  };
});
