import { useEffect, useState } from "react";

/** Chrome / Edge / Samsung Internet / Android install prompt event */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallState = {
  /** Show the "Install app" button */
  canInstall: boolean;
  /** Already installed (opened as an app): nothing to offer */
  installed: boolean;
  /** The browser offered its install dialog (Chromium); otherwise only manual steps work */
  canPrompt: boolean;
  /** iPhone/iPad Safari: no prompt API, the user installs via Share → Add to Home Screen */
  isIOS: boolean;
  /** Opens the native install dialog (Chromium browsers) */
  install: () => Promise<void>;
};

const isStandalone = (): boolean =>
  window.matchMedia("(display-mode: standalone)").matches ||
  // iOS Safari
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const detectIOS = (): boolean =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPadOS reports itself as a Mac with touch support
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/**
 * PWA installation across devices:
 * - Chromium (desktop + Android): captures `beforeinstallprompt` to trigger it from our button
 * - iOS / iPadOS Safari: exposes `isIOS` so we can show the manual steps
 * - Already installed (standalone): nothing to show
 */
export const useInstallPrompt = (): InstallState => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone);
  const isIOS = detectIOS();

  useEffect(() => {
    const handlePrompt = (event: Event): void => {
      event.preventDefault(); // keep it for our own button
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = (): void => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const install = async (): Promise<void> => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setDeferredPrompt(null);
  };

  return {
    canInstall: !installed && (deferredPrompt !== null || isIOS),
    installed,
    canPrompt: deferredPrompt !== null,
    isIOS,
    install,
  };
};
