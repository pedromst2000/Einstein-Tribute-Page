import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Wifi, WifiOff } from "lucide-react";

const BACK_VISIBLE_MS = 3500;
/** How long the "no connection" notice shows before the offline page opens */
const REDIRECT_AFTER_MS = 2800;
/** The branded offline page and its script (public/), kept by the browser */
const OFFLINE_CACHE = "einstein-offline";
const OFFLINE_FILES = ["/offline.html", "/offline.js"];

type State = "online" | "offline" | "back";

/** Stores the offline page as soon as the site opens, so it is there when the network is gone */
const keepOfflinePage = (): void => {
  if (!("caches" in window)) return;
  caches
    .open(OFFLINE_CACHE)
    .then((cache) => cache.addAll(OFFLINE_FILES))
    .catch(() => undefined);
};

/**
 * No connection: the browser's "offline" is always right; its "online" can be wrong
 * (captive Wi-Fi, flaky data), so the site itself is asked too
 */
const isReallyOffline = (): Promise<boolean> =>
  navigator.onLine === false
    ? Promise.resolve(true)
    : fetch(`/version.json?ping=${Date.now()}`, { cache: "no-store" })
        .then(() => false)
        .catch(() => true);

/**
 * Opens the branded offline page (stored by the service worker and by keepOfflinePage),
 * which brings the visitor back to this same page once the connection returns
 */
const openOfflinePage = (): void => {
  const { pathname, search, hash } = window.location;
  window.location.replace(
    `/offline.html?from=${encodeURIComponent(pathname + search + hash)}`,
  );
};

/**
 * When the connection drops while browsing (or the page is opened / refreshed without
 * one), a notice in the site's style says so, then the branded offline page opens: it
 * checks the connection on its own and brings the visitor back to the same page as soon
 * as it returns. Pages requested from the network without a connection get the same
 * offline page from the service worker.
 */
const ConnectionNotice: React.FC = () => {
  const { t } = useTranslation();
  const [state, setState] = useState<State>(() =>
    typeof navigator !== "undefined" && navigator.onLine === false
      ? "offline"
      : "online",
  );

  useEffect(() => {
    let timer = 0;
    let redirect = 0;
    const idle = window.setTimeout(keepOfflinePage, 4000);
    const handleOffline = (): void => {
      window.clearTimeout(timer);
      window.clearTimeout(redirect);
      setState("offline");
      // The notice first, then the offline page
      redirect = window.setTimeout(() => {
        void isReallyOffline().then((offline) => {
          if (offline) openOfflinePage();
        });
      }, REDIRECT_AFTER_MS);
    };
    // Opened (or refreshed) without a connection - e.g. the page came from the browser
    // cache or a local server: the same notice, then the offline page
    if (navigator.onLine === false) handleOffline();
    const handleOnline = (): void => {
      window.clearTimeout(redirect);
      setState("back");
      timer = window.setTimeout(() => setState("online"), BACK_VISIBLE_MS);
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      window.clearTimeout(timer);
      window.clearTimeout(redirect);
      window.clearTimeout(idle);
    };
  }, []);

  const offline = state === "offline";

  return (
    <AnimatePresence>
      {state !== "online" && (
        <motion.div
          key={state}
          role={offline ? "alert" : "status"}
          initial={{ opacity: 0, y: -20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed top-[14px] left-1/2 z-[130] flex w-[calc(100vw-24px)] max-w-[460px] 4xl:max-w-[600px] -translate-x-1/2 items-start gap-[12px] rounded-[18px] border bg-slate-950/90 p-[14px] 4xl:p-[20px] shadow-[0_20px_50px_-24px_rgba(139,92,246,0.5)] backdrop-blur-md ${
            offline ? "border-amber-500/40" : "border-emerald-400/30"
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center size-[36px] 4xl:size-[46px] rounded-full border ${
              offline
                ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                : "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
            }`}
          >
            {offline ? (
              <WifiOff className="size-[17px] 4xl:size-[22px]" />
            ) : (
              <Wifi className="size-[17px] 4xl:size-[22px]" />
            )}
          </span>
          <div>
            <p className="font-manrope-semibold text-[14px] 4xl:text-[18px] text-white">
              {offline ? t("connection.lostTitle") : t("connection.backTitle")}
            </p>
            {offline && (
              <p className="mt-[2px] font-manrope-regular text-[12px] leading-[18px] 4xl:text-[15px] 4xl:leading-[23px] text-slate-300">
                {t("connection.lostText")}
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ConnectionNotice;
