import { COSMOS_LANDSCAPE_EVENT, type CosmosLandscapeDetail } from "./events";
import { cosmicSound } from "./sound";

const LANDSCAPE_CLASS = "cosmos-landscape";
const listeners = new Set<() => void>();
let active = false;

const apply = (next: boolean): void => {
  if (next === active) return;
  active = next;
  document.documentElement.classList.toggle(LANDSCAPE_CLASS, active);
  // Its own ambient music, and the sound of lifting off into the universe (or back)
  cosmicSound.setLandscape(active);
  cosmicSound.play(active ? "enterUniverse" : "exitUniverse");
  listeners.forEach((listener) => listener());
};

if (typeof window !== "undefined") {
  window.addEventListener(COSMOS_LANDSCAPE_EVENT, (event) =>
    apply((event as CustomEvent<CosmosLandscapeDetail>).detail.active),
  );
}

export const landscape = {
  isActive: (): boolean => active,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  set: (next: boolean): void => {
    window.dispatchEvent(
      new CustomEvent<CosmosLandscapeDetail>(COSMOS_LANDSCAPE_EVENT, {
        detail: { active: next },
      }),
    );
  },
};
