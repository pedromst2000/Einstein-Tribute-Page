import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import i18n, { i18nReady } from "../i18n";

await i18nReady;

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("en");
});

// Browser APIs missing in jsdom (used by Motion, the header and the canvas background)
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
});

class ObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);
}
Object.defineProperty(window, "IntersectionObserver", {
  writable: true,
  value: ObserverMock,
});
Object.defineProperty(window, "ResizeObserver", {
  writable: true,
  value: ObserverMock,
});

HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
Element.prototype.scrollIntoView = vi.fn();
window.scrollTo = vi.fn() as never;
