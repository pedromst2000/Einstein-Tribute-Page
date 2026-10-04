import type { MouseEvent } from "react";

/** Duration of the mobile menu collapse animation (see Header) */
const MENU_CLOSE_DELAY_MS = 320;

/**
 * Smoothly scrolls to a section without touching the URL (no "#hash" in the address bar)
 */
export const scrollToSection = (id: string): void => {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
};

/**
 * onClick handler for in-page links: keeps the semantic href but avoids the hash.
 * When a callback is given (e.g. closing the mobile menu) it runs first and the
 * scroll starts after the menu animation - otherwise removing the tapped link
 * cancels the smooth scroll on mobile browsers.
 */
export const handleSectionLink =
  (id: string, onNavigate?: () => void) =>
  (event: MouseEvent<HTMLAnchorElement>): void => {
    event.preventDefault();
    if (!onNavigate) {
      scrollToSection(id);
      return;
    }
    onNavigate();
    window.setTimeout(() => scrollToSection(id), MENU_CLOSE_DELAY_MS);
  };
