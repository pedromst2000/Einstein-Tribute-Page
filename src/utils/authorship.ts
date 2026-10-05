const AUTHOR = "Pedro Teixeira";
const AUTHOR_URL = "https://github.com/pedromst2000";
/**
 * Fixed here on purpose (not read from VITE_SITE_URL): a copy deployed with its own
 * environment variables still points to - and is checked against - the original
 */
const OFFICIAL_URL = "https://einstein-tribute-page.onrender.com";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** The official domain, its Render previews, or a local copy for development */
const isOfficialHost = (hostname: string): boolean =>
  hostname === new URL(OFFICIAL_URL).hostname ||
  /^einstein-tribute-page(-pr-\d+)?\.onrender\.com$/.test(hostname) ||
  LOCAL_HOSTS.includes(hostname) ||
  hostname.endsWith(".local");

const showOriginalBadge = (): void => {
  const badge = document.createElement("a");
  badge.href = OFFICIAL_URL;
  badge.target = "_blank";
  badge.rel = "noopener author";
  badge.textContent = `Original website by ${AUTHOR} ↗`;
  badge.setAttribute(
    "style",
    [
      "position:fixed",
      "right:12px",
      "bottom:12px",
      "z-index:2147483647",
      "padding:6px 12px",
      "border-radius:999px",
      "border:1px solid rgb(201 151 249 / 50%)",
      "background:rgb(2 3 15 / 85%)",
      "color:#e2e8f0",
      "font:500 12px/1.4 system-ui,sans-serif",
      "text-decoration:none",
    ].join(";"),
  );
  document.body.append(badge);
};

export const signAuthorship = (): void => {
  console.info(
    `%cEinstein Tribute Page%c\n© 2026 ${AUTHOR} (@pedromst2000) - all rights reserved.\nOfficial website: ${OFFICIAL_URL}\nAuthor: ${AUTHOR_URL}`,
    "font:700 16px system-ui;color:#c997f9",
    "font:400 12px system-ui;color:#94a3b8",
  );
  if (!isOfficialHost(window.location.hostname)) showOriginalBadge();
};
