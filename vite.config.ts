import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { defineConfig } from "vitest/config";
import { loadEnv, transformWithEsbuild, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import JavaScriptObfuscator from "javascript-obfuscator";

const THEME_COLOR = "#02030f";
/** The "no connection" page and its script (public/), stored by the service worker */
const OFFLINE_FILES = ["/offline.html", "/offline.js"];
const LANGUAGES = ["en", "es", "pt", "fr", "de", "it"];
/** Cache Storage of the service worker (this config has no DOM types) */
type OfflineCaches = {
  match: (
    url: string,
    options: { ignoreSearch: boolean },
  ) => Promise<Response | undefined>;
};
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

type LoaderTexts = {
  tagline: string;
  steps: string[];
  didYouKnow: string;
  facts: string[];
  skip: string;
  soundHint: string;
};

/**
 * The loading screen already speaks the page's language on the very first paint (before
 * any JavaScript): the app then carries on from the same texts, with no second loader
 */
const loaderInLanguage = (html: string, lang: string): string => {
  const { loader } = JSON.parse(
    readFileSync(`src/i18n/locales/${lang}.json`, "utf-8"),
  ) as { loader: LoaderTexts };
  const fill = (source: string, id: string, content: string): string =>
    source.replace(
      new RegExp(`(<[a-z]+ id="${id}"[^>]*>)[^<]*(</[a-z]+>)`),
      `$1${content}$2`,
    );
  let page = fill(html, "preloader-banner", escapeHtml(loader.tagline));
  page = fill(page, "preloader-label", escapeHtml(loader.steps[0]));
  page = fill(page, "preloader-skip", escapeHtml(loader.skip));
  page = fill(page, "preloader-hint", escapeHtml(loader.soundHint));
  return page.replace(
    /(<p id="preloader-tip"[^>]*>)[\s\S]*?(<\/p>)/,
    `$1<strong>${escapeHtml(loader.didYouKnow)}</strong>${escapeHtml(loader.facts[0])}$2`,
  );
};

/** Development server: each language URL gets its translated loading screen too */
const loaderTexts = (): Plugin => ({
  name: "loader-texts",
  transformIndexHtml: (html, ctx) => {
    const lang = (ctx.originalUrl ?? "/").split(/[/?#]/)[1] ?? "";
    return loaderInLanguage(html, LANGUAGES.includes(lang) ? lang : "en");
  },
});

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
      const page = loaderInLanguage(html, lang)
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

/** Copyright banner on top of every script: authorship travels with the code */
const BANNER = `/*! Einstein Tribute Page | ${COPYRIGHT} | ${REPOSITORY_URL} */\n`;

/** Folders of public/ whose files are published under hash-only names */
const HASHED_PUBLIC_DIRS = ["assets", "audio"];

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(join(dir, entry.name))
      : [join(dir, entry.name)],
  );

/** "/assets/fonts/Manrope-Light.woff2" → "/assets/<hash>.woff2", for every hashed public file */
const publicFileNames = (): Map<string, string> => {
  const names = new Map<string, string>();
  for (const dir of HASHED_PUBLIC_DIRS) {
    for (const file of listFiles(join("public", dir))) {
      const hash = createHash("sha256")
        .update(readFileSync(file))
        .digest("base64url")
        .slice(0, 10);
      const url = "/" + relative("public", file).replaceAll("\\", "/");
      names.set(url, `/assets/${hash}${extname(file)}`);
    }
  }
  return names;
};

/**
 * Our own CSS classes and keyframes (src/styles: avatar-glow, header-glass, …), each with
 * a short hashed name. Tailwind utilities stay as they are (generic, they reveal nothing),
 * and so do classes built at runtime from a template (`card-${color}`)
 */
const classNameRenames = (): { pattern: RegExp; hashed: string }[] => {
  const styles = listFiles("src/styles")
    .filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(file, "utf-8"))
    .join("\n");
  const sources = listFiles("src")
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(file, "utf-8"))
    .join("\n");
  const dynamicPrefixes = [...sources.matchAll(/([a-z][\w-]*-)\$\{/g)].map(
    (match) => match[1],
  );
  const names = new Set(
    [...styles.matchAll(/(?:\.|@keyframes\s+)([a-z][\w-]*-[\w-]+)/g)]
      .map((match) => match[1])
      .filter(
        (name) => !dynamicPrefixes.some((prefix) => name.startsWith(prefix)),
      ),
  );
  return [...names].map((name) => ({
    pattern: new RegExp(`(?<![\\w-])${name}(?![\\w-])`, "g"),
    hashed: `x${createHash("sha256").update(name).digest("hex").slice(0, 6)}`,
  }));
};

const hiddenName = (name: string): string =>
  `x${createHash("sha256").update(name).digest("hex").slice(0, 6)}`;

const LIBRARY_MARKERS: [RegExp, string][] = [
  // React / three.js DevTools hooks and globals (only read when they exist)
  [/__REACT_DEVTOOLS_GLOBAL_HOOK__/g, hiddenName("react-hook")],
  [/__THREE_DEVTOOLS__/g, hiddenName("three-devtools")],
  [/__THREE__/g, hiddenName("three-global")],
  [/___TYPEWRITER_JS_STYLES_ADDED___/g, hiddenName("typewriter-global")],
  [/__reactRouterVersion/g, hiddenName("router-global")],
  [/MotionIsMounted/g, hiddenName("motion-global")],
  [/(["'`])typewriter-wrapper(["'`])/g, `$1${hiddenName("typewriter")}$2`],
  // three.js labels its <canvas> (visible in Elements): data-engine="three.js r186"
  [/[\w$]+\.setAttribute\("data-engine","three\.js r\d+"\)/g, "0"],
  // Class names in the page: lucide icons and the typewriter effect
  [/(["'`])lucide(?=["'`-])/g, `$1${hiddenName("icon")}`],
  [/Typewriter(?=__|-cursor|["'`\s.])/g, hiddenName("typewriter")],
  // Log prefixes and documentation links in error messages
  [/(["'`])THREE\./g, "$1"],
  [/(["'`])(react-)?i18next::? ?/g, "$1"],
  [
    /https?:\/\/(?:[\w-]+\.)*(?:react\.dev|reactrouter\.com|i18next\.com|threejs\.org|jcgt\.org)[^"'`\s]*/g,
    "",
  ],
];

const hideLibraryMarkers = (code: string): string =>
  LIBRARY_MARKERS.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    code,
  );

/**
 * Hides what the published files are made of:
 * - fonts, images, SVGs and audio published as assets/<hash>.<ext> (no URL reveals a font
 *   family or a file name)
 * - our own CSS classes and keyframes renamed to short hashes, in CSS, HTML and JS
 * - every chunk of our own code (src/) obfuscated and locked to the site's domains (a
 *   copied script sends the visitor back here); third-party libraries live in their own
 *   vendor chunks, just minified, without the markers that name them (LIBRARY_MARKERS)
 *
 * Everything happens before Rollup hashes the file names (transform / renderChunk), so a
 * changed file always gets a new name: browsers and the service worker cache /assets/*
 * forever, and a reused name would serve them stale content
 */
const protectBuild = (siteUrl: string): Plugin => {
  let outDir = "dist";
  let publicFiles = new Map<string, string>();
  let classNames: { pattern: RegExp; hashed: string }[] = [];
  const rewrite = (text: string): string => {
    // Longest first: no path is replaced inside a longer one
    const urls = [...publicFiles.keys()].sort((a, b) => b.length - a.length);
    const withPaths = urls.reduce(
      (result, url) => result.replaceAll(url, publicFiles.get(url)!),
      text,
    );
    return classNames.reduce(
      (result, { pattern, hashed }) => result.replace(pattern, hashed),
      withPaths,
    );
  };

  return {
    name: "protect-build",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    buildStart() {
      publicFiles = publicFileNames();
      classNames = classNameRenames();
      for (const [url, hashed] of publicFiles) {
        this.emitFile({
          type: "asset",
          fileName: hashed.slice(1),
          source: readFileSync(join("public", url)),
        });
      }
    },
    // Our modules once compiled (TSX → JS, JSON → JS, CSS after Tailwind)
    transform(code, id) {
      const file = id.split("?")[0].replaceAll("\\", "/");
      if (file.includes("/node_modules/") || !file.includes("/src/")) return;
      if (!/\.(tsx?|css|json)$/.test(file)) return;
      const result = rewrite(code);
      return result === code ? undefined : { code: result, map: null };
    },
    // The final HTML pages (index.html and the localized copies): paths rewritten once
    // Vite has rebuilt the srcset attributes, development comments removed and the inline
    // loader styles minified. HTML has no hash in its name, so changing it here is safe
    generateBundle: {
      order: "post",
      async handler(_, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type !== "asset" || !output.fileName.endsWith(".html"))
            continue;
          let html = rewrite(String(output.source)).replace(
            /\s*<!--[\s\S]*?-->/g,
            "",
          );
          for (const [block, css] of html.matchAll(
            /<style>([\s\S]*?)<\/style>/g,
          )) {
            const { code } = await transformWithEsbuild(css, "inline.css", {
              loader: "css",
              minify: true,
            });
            html = html.replace(block, () => `<style>${code.trim()}</style>`);
          }
          output.source = html;
        }
      },
    },
    renderChunk: {
      // After minification, before the file names are hashed
      order: "post",
      handler(code, chunk) {
        const ids = Object.keys(chunk.modules);
        const ownCode =
          ids.length > 0 && !ids.some((id) => id.includes("node_modules"));
        if (!ownCode)
          return { code: BANNER + hideLibraryMarkers(code), map: null };
        // The 3D scene runs every frame: no control-flow flattening there (60 fps)
        const hotPath = ids.some((id) => /cosmos|StarField/i.test(id));
        const obfuscated = JavaScriptObfuscator.obfuscate(code, {
          target: "browser",
          sourceMap: false,
          compact: true,
          identifierNamesGenerator: "hexadecimal",
          renameGlobals: false,
          // Rollup/Vite placeholders, filled in after this hook: they must stay plain
          reservedStrings: ["!~\\{", "__VITE_"],
          // Stops working when copied to another domain (sends the visitor back here)
          domainLock: [new URL(siteUrl).hostname, "localhost", "127.0.0.1"],
          domainLockRedirectUrl: siteUrl,
          // Breaks itself if reformatted ("pretty print") to be read or edited
          selfDefending: true,
          disableConsoleOutput: true,
          stringArray: true,
          stringArrayEncoding: ["base64"],
          stringArrayThreshold: 1,
          stringArrayRotate: true,
          stringArrayShuffle: true,
          stringArrayIndexShift: true,
          stringArrayWrappersCount: 2,
          stringArrayWrappersType: "function",
          // Balanced for speed on phones: strings split in longer pieces, and only part of
          // the control flow flattened / padded with dead code (the full settings made the
          // app chunks ~3x bigger and slow to start on mid-range phones)
          splitStrings: true,
          splitStringsChunkLength: 16,
          transformObjectKeys: true,
          numbersToExpressions: false,
          controlFlowFlattening: !hotPath,
          controlFlowFlatteningThreshold: 0.15,
          deadCodeInjection: !hotPath,
          deadCodeInjectionThreshold: 0.05,
        }).getObfuscatedCode();
        // The obfuscator drops comments: the authorship banner goes back on top
        return { code: BANNER + obfuscated, map: null };
      },
    },
    // Vite also copies public/ as-is: the original (unhashed) copies are removed
    writeBundle() {
      for (const dir of HASHED_PUBLIC_DIRS) {
        for (const sub of readdirSync(join("public", dir)))
          rmSync(join(outDir, dir, sub), { recursive: true, force: true });
        if (dir !== "assets")
          rmSync(join(outDir, dir), { recursive: true, force: true });
      }
    },
  };
};

/** Third-party libraries split into their own (cacheable) chunks */
const vendorChunk = (id: string): string | undefined => {
  if (!id.includes("node_modules")) return;
  if (id.includes("/three/")) return "v-three";
  if (/\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id))
    return "v-react";
  if (/\/(motion|framer-motion|motion-dom|motion-utils)\//.test(id))
    return "v-motion";
  if (/\/(i18next|react-i18next)\//.test(id)) return "v-i18n";
  return "v-libs";
};

/** The contents of sitemap.xml, robots.txt, llms.txt, humans.txt, security.txt and version.json */
const buildSeoFiles = (siteUrl: string): Record<string, string> => {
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
  return Object.fromEntries(
    Object.entries(files).map(([fileName, lines]) => [
      fileName,
      lines.join("\n"),
    ]),
  );
};

const SEO_FILE_TYPES: Record<string, string> = {
  ".xml": "application/xml; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

/**
 * Writes the SEO files into the build, and serves the same files from the dev server - without
 * it the SPA fallback answers /robots.txt with index.html, and Lighthouse reports every HTML
 * line as an invalid robots.txt rule
 */
const seoFiles = (siteUrl: string): Plugin => ({
  name: "seo-files",
  generateBundle() {
    for (const [fileName, source] of Object.entries(buildSeoFiles(siteUrl))) {
      this.emitFile({ type: "asset", fileName, source });
    }
  },
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = req.url?.split("?")[0].replace(/^\//, "") ?? "";
      const source = buildSeoFiles(siteUrl)[path];
      if (source === undefined) return next();
      res.setHeader(
        "Content-Type",
        SEO_FILE_TYPES[path.slice(path.lastIndexOf("."))] ?? "text/plain",
      );
      res.end(source);
    });
  },
});

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  // Production URL (canonical links, sitemap, social cards) - set VITE_SITE_URL in .env
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const siteUrl = (
    env.VITE_SITE_URL ?? "https://einstein-tribute-page.onrender.com"
  ).replace(/[/]$/, "");

  return {
    plugins: [
      react(),
      tailwindcss(),
      siteUrlInHtml(siteUrl),
      loaderTexts(),
      seoFiles(siteUrl),
      localizedPages(siteUrl),
      protectBuild(siteUrl),
      // Installable PWA + offline support (service worker generated by Workbox at build time)
      mode !== "test" &&
        VitePWA({
          registerType: "autoUpdate",
          injectRegister: "script-defer",
          // Also installable while developing (`npm run dev`). No navigation fallback to
          // the app shell: without a connection, pages get the "no connection" page
          devOptions: {
            enabled: true,
            type: "module",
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
            // No offline copy of the site: only the "no connection" page (and its icon)
            // is stored, so it can be shown when the network is gone. Only in builds: the
            // dev service worker is generated in dev-dist, which has no public files
            // (a glob there matches nothing and Workbox warns on every start)
            globPatterns: command === "build" ? ["favicon.ico"] : [],
            // Listed explicitly (with a content revision) so it is stored in development
            // too, where file globs are not used
            additionalManifestEntries: OFFLINE_FILES.map((url) => ({
              url,
              revision: createHash("sha256")
                .update(readFileSync(`public${url}`))
                .digest("hex")
                .slice(0, 12),
            })),
            cleanupOutdatedCaches: true,
            skipWaiting: true,
            clientsClaim: true,
            runtimeCaching: [
              {
                // Pages always come from the network; without a connection, the
                // branded "no connection" page answers instead of the browser's error -
                // from the precache (production) or the copy the app stores as soon as it
                // opens (src/components/ConnectionNotice.tsx, development too)
                urlPattern: ({ request }) => request.mode === "navigate",
                handler: "NetworkOnly",
                options: {
                  plugins: [
                    {
                      // Runs in the service worker (serialised by Workbox)
                      handlerDidError: async () =>
                        (await (
                          globalThis as unknown as { caches: OfflineCaches }
                        ).caches.match("/offline.html", {
                          ignoreSearch: true,
                        })) ?? Response.error(),
                    },
                  ],
                },
              },
              {
                // The "no connection" page and its script, outside the precache too
                urlPattern: ({ url }) =>
                  url.pathname === "/offline.html" ||
                  url.pathname === "/offline.js",
                handler: "NetworkFirst",
                options: {
                  cacheName: "einstein-offline",
                  networkTimeoutSeconds: 3,
                },
              },
              {
                // Theme music (public/audio, published under assets/<hash>): downloaded once, on the first zoom
                urlPattern: /\/assets\/[^/]+\.(?:mp3|ogg|m4a)$/i,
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
    build: {
      sourcemap: false,
      cssCodeSplit: true,
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks: vendorChunk,
          // Hash-only names: no file reveals which component or module it holds
          entryFileNames: "assets/[hash].js",
          chunkFileNames: "assets/[hash].js",
          assetFileNames: "assets/[hash][extname]",
        },
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      // All UI tests live in src/test and always end with .test.tsx / .test.ts
      include: ["src/test/**/*.test.{ts,tsx}"],
      css: false,
      // `npm run test:coverage`: the interface and its logic. The WebGL universe (shaders,
      // three.js scenes) cannot run in jsdom and is checked in the browser instead
      coverage: {
        provider: "v8",
        include: ["src/**/*.{ts,tsx}"],
        exclude: [
          "src/test/**",
          "src/main.tsx",
          "src/utils/cosmosScene.ts",
          "src/utils/cosmos/{blackHole,galaxies,galaxyGlow,gravitationalWave,milkyWay,nebulae,shared,sky}.ts",
        ],
        reporter: ["text-summary", "text"],
      },
    },
  };
});
