import React, { startTransition, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  Atom,
  Clock,
  Compass,
  Globe,
  Infinity as InfinityIcon,
  Lightbulb,
  Moon,
  Music,
  Orbit,
  Rocket,
  Sigma,
  Sparkles,
  Star,
  Sun,
  Telescope,
  type LucideIcon,
} from "lucide-react";
import { AppReadyContext } from "../hooks/useAppReady";
import { cosmicSound } from "../utils/cosmos/sound";

/**
 * A short show, like a game's loading screen: long enough to read two or three "did you
 * know?" facts (one every FACT_MS), short enough never to make anyone wait. Counted from
 * the start of the navigation, so the time before the app runs is part of it. "Skip"
 * ends it at any moment once the page is ready
 */
const INTRO_MS = 7500;
const MAX_DURATION_MS = 14000; // safety net: never block the page on a slow network
const FADE_OUT_MS = 900;
const STEP_MS = 1100; // a new loading phrase
const FACT_MS = 3400; // a new "did you know?"
const ICON_EVERY_MS = 320; // a new floating icon
const MAX_ICONS = 8;
// Same responsive candidates as the hero portrait, so the browser picks (and decodes) the same file
const CRITICAL_IMAGE = {
  src: "/assets/images/Einstein-Avatar.webp",
  srcset:
    "/assets/images/Einstein-Avatar-300.webp 300w, /assets/images/Einstein-Avatar.webp 500w",
  sizes: "(min-width: 1920px) 420px, (min-width: 1024px) 250px, 160px",
};

/** The badges lighting up one by one (his life and the universe) */
const BADGES: LucideIcon[] = [
  Compass, // the compass of his childhood
  Lightbulb, // the miracle year
  Clock, // time dilation
  Sigma, // the equations
  Orbit, // gravity, curved spacetime
  Music, // his violin
  Telescope, // the eclipse of 1919
  Atom, // quantum physics
  Sparkles, // the universe
];

/** Floating icons around the screen */
const ICONS: LucideIcon[] = [
  Atom,
  Orbit,
  Sparkles,
  Star,
  Telescope,
  Rocket,
  Lightbulb,
  Clock,
  Compass,
  Music,
  Sigma,
  InfinityIcon,
  Globe,
  Moon,
  Sun,
];
const COLORS = ["#c997f9", "#60a5fa", "#f59e0b", "#a78bfa", "#93c5fd"];

type FloatingIcon = {
  id: number;
  Icon: LucideIcon;
  x: number;
  y: number;
  size: number;
  color: string;
  rotate: number;
};

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

const random = (min: number, max: number): number =>
  min + Math.random() * (max - min);

/** Swaps the text of an element with a short fade (the static loader is plain HTML) */
const swapText = (element: HTMLElement | null, html: string): void => {
  if (!element) return;
  element.classList.add("is-changing");
  window.setTimeout(() => {
    element.innerHTML = html;
    element.classList.remove("is-changing");
  }, 300);
};

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type PreloaderProps = {
  children: React.ReactNode;
};

/**
 * Preloader Component
 * The loader markup lives in index.html (visible on the very first paint, before JS).
 * The page renders right away underneath it (fast LCP). Like the loading screen of a
 * game (The Sims 3), every visit gets a ~15 s show: hexagon badges of his life and of
 * the universe light up one by one with the real progress bar, playful loading phrases
 * change, a "did you know?" fact rotates and icons pop up around the screen, over the
 * soft sound of cosmic dust. "Skip" ends the wait once the page is ready.
 * index.html already shows the same texts in the page's language and starts the bar, so
 * the app carries on from there: a single loading screen from the first paint.
 */
const Preloader: React.FC<PreloaderProps> = ({ children }) => {
  const { t } = useTranslation();
  const [isReady, setIsReady] = useState(false);
  const [icons, setIcons] = useState<FloatingIcon[]>([]);
  const [litBadges, setLitBadges] = useState(0);
  const [iconHost] = useState(() => document.getElementById("preloader-icons"));
  // The hexagon badges are already on screen (index.html): each one gets its icon, and
  // lights up with a pop once the progress reaches it (CSS from index.html)
  const [badges] = useState(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>("#preloader-hexes .pl-badge"),
    ).slice(0, BADGES.length),
  );
  const nextIcon = useRef(0);
  const reducedMotion = useRef(
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  // Translated texts: banner, loading phrases, facts, footer
  useEffect(() => {
    if (isReady) return;
    const label = document.getElementById("preloader-label");
    const tip = document.getElementById("preloader-tip");
    const steps = t("loader.steps", { returnObjects: true }) as string[];
    const facts = t("loader.facts", { returnObjects: true }) as string[];

    // index.html already shows the first phrase and the first fact
    let fact = 1;
    const showFact = (): void => {
      if (!tip || !Array.isArray(facts) || !facts.length) return;
      swapText(
        tip,
        `<strong>${escapeHtml(t("loader.didYouKnow"))}</strong>${escapeHtml(facts[fact % facts.length])}`,
      );
      fact += 1;
    };
    let step = 0;
    const stepTimer = window.setInterval(() => {
      if (!Array.isArray(steps) || steps.length < 2) return;
      step = (step + 1) % steps.length;
      swapText(label, escapeHtml(steps[step]));
    }, STEP_MS);
    const factTimer = window.setInterval(showFact, FACT_MS);
    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(factTimer);
    };
  }, [t, isReady]);

  // Icons popping up at random around the screen (not with reduced motion)
  useEffect(() => {
    if (isReady || !iconHost || reducedMotion.current) return;
    const timer = window.setInterval(() => {
      const { innerWidth: width, innerHeight: height } = window;
      // On a ring around the middle, where the title and the bar sit
      const angle = random(0, Math.PI * 2);
      const spread = random(0, 1);
      const radiusX = Math.max(160, width * 0.32) + spread * width * 0.14;
      const radiusY = Math.max(260, height * 0.36) + spread * height * 0.1;
      const icon: FloatingIcon = {
        id: nextIcon.current++,
        Icon: ICONS[Math.floor(Math.random() * ICONS.length)],
        x: Math.min(
          width - 40,
          Math.max(8, width / 2 + Math.cos(angle) * radiusX),
        ),
        y: Math.min(
          height - 40,
          Math.max(8, height / 2 + Math.sin(angle) * radiusY),
        ),
        size: random(16, 30),
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotate: random(-25, 25),
      };
      setIcons((current) => [...current.slice(-(MAX_ICONS - 1)), icon]);
    }, ICON_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [isReady, iconHost]);

  useEffect(() => {
    let cancelled = false;
    const bar = document.getElementById("preloader-bar");
    const skipButton = document.getElementById("preloader-skip");
    // From the start of the navigation (performance.now() = 0): the same clock as the bar
    // that index.html started filling
    const minimum = Math.max(0, INTRO_MS - performance.now());
    const start = 0;

    const portrait = new Image();
    portrait.sizes = CRITICAL_IMAGE.sizes;
    portrait.srcset = CRITICAL_IMAGE.srcset;
    portrait.src = CRITICAL_IMAGE.src;

    // Progress: what is really loaded (fonts, portrait), paced by the intro's length
    let loaded = 0;
    const track = (promise: Promise<unknown> | undefined): Promise<void> =>
      Promise.resolve(promise)
        .catch(() => undefined)
        .then(() => {
          loaded += 1;
        });
    const assetsReady = Promise.all([
      track(document.fonts?.ready),
      track(portrait.decode?.()),
    ]);
    bar?.classList.add("is-tracking");
    let frameId = 0;
    let lit = 0;
    const paint = (now: number): void => {
      const time = Math.min(1, (now - start) / INTRO_MS);
      // Eased like a game's bar: quick start, a few pauses, a final rush
      const eased = time - Math.sin(time * Math.PI * 4) * 0.02;
      const progress = Math.max(0, Math.min(eased, 0.12 + (loaded / 2) * 0.88));
      bar?.style.setProperty("--progress", String(progress));
      const badges = Math.min(
        BADGES.length,
        Math.floor(progress * (BADGES.length + 0.4)),
      );
      if (badges !== lit) {
        lit = badges;
        setLitBadges(badges);
      }
      frameId = requestAnimationFrame(paint);
    };
    frameId = requestAnimationFrame(paint);

    // The dust of the universe starts with the app (useSoundUnlock); when the browser
    // holds it back until a gesture, a hint says a tap turns it on
    const hint = document.getElementById("preloader-hint");
    const showHint = (): void => {
      if (hint) hint.hidden = !cosmicSound.isBlocked();
    };
    const hintTimer = window.setTimeout(showHint, 600);
    const unsubscribe = cosmicSound.subscribe(showHint);

    // "Skip" ends the show (once the page is ready)
    let skip: (() => void) | null = null;
    const skipped = new Promise<void>((resolve) => {
      skip = resolve;
    });
    const handleSkip = (): void => skip?.();
    skipButton?.addEventListener("click", handleSkip);

    const done = Promise.race([
      Promise.all([assetsReady, Promise.race([wait(minimum), skipped])]),
      wait(MAX_DURATION_MS),
    ]);
    done.then(() => {
      if (cancelled) return;
      bar?.style.setProperty("--progress", "1");
      setLitBadges(BADGES.length);
      // A breath at 100 % before the universe opens. The page behind is prepared as a
      // transition: React renders it in small slices while the loader keeps animating
      // (one long freeze on slow phones otherwise), then the loader fades out
      window.setTimeout(() => {
        if (!cancelled) startTransition(() => setIsReady(true));
      }, 450);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(hintTimer);
      unsubscribe();
      skipButton?.removeEventListener("click", handleSkip);
    };
  }, []);

  useEffect(() => {
    badges.forEach((badge, index) =>
      badge.classList.toggle("is-lit", index < litBadges),
    );
  }, [badges, litBadges]);

  useEffect(() => {
    if (!isReady) return;
    const loader = document.getElementById("preloader");
    loader?.classList.add("is-hidden");
    const timer = window.setTimeout(() => loader?.remove(), FADE_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [isReady]);

  return (
    <AppReadyContext.Provider value={isReady}>
      {!isReady &&
        badges.map((badge, index) => {
          const Icon = BADGES[index];
          return createPortal(
            <Icon strokeWidth={1.6} />,
            badge,
            `badge-${index}`,
          );
        })}
      {iconHost &&
        !isReady &&
        createPortal(
          <AnimatePresence>
            {icons.map(({ id, Icon, x, y, size, color, rotate }) => (
              <motion.span
                key={id}
                className="absolute"
                style={{ left: x, top: y, color }}
                initial={{ opacity: 0, scale: 0.2, rotate: rotate - 40, y: 10 }}
                animate={{
                  opacity: [0, 0.9, 0.9, 0],
                  scale: [0.2, 1.15, 1, 0.9],
                  rotate,
                  y: [10, 0, -14, -26],
                }}
                transition={{ duration: 2.4, ease: "easeOut" }}
              >
                <Icon
                  strokeWidth={1.5}
                  style={{
                    width: size,
                    height: size,
                    filter: `drop-shadow(0 0 8px ${color})`,
                  }}
                />
              </motion.span>
            ))}
          </AnimatePresence>,
          iconHost,
        )}
      {children}
    </AppReadyContext.Provider>
  );
};

export default Preloader;
