/**
 * Events between the 3D universe (lazy three.js chunk) and the React UI.
 * Kept free of three.js imports so the page components never pull the 3D bundle.
 */

/** Famous objects with their own name and fact in the translations (cosmos.objects.*) */
export type CosmosObjectKey =
  | "sgrA"
  | "m87"
  | "cygX1"
  | "ton618"
  | "milkyWay"
  | "andromeda"
  | "triangulum"
  | "whirlpool"
  | "sombrero"
  | "pinwheel"
  | "centaurusA";

/** Hubble types of the distant galaxies (translated in cosmos.types.* / cosmos.generic.*) */
export type CosmosGalaxyShape =
  | "spiral"
  | "barred"
  | "elliptical"
  | "lenticular"
  | "irregular"
  | "ring"
  | "interacting";

/** Accent colour of the explore card (same identity as the timeline) */
export type CosmosAccent = "purple" | "blue" | "cosmic";

/** What the visitor is hovering / exploring */
export type CosmosObject = {
  /** Unique id in the scene */
  id: string;
  kind: "blackHole" | "galaxy";
  /** Famous object (translated name + fact), or none for catalogue galaxies */
  key?: CosmosObjectKey;
  /** Catalogue designation of distant galaxies (the same in every language) */
  name?: string;
  shape?: CosmosGalaxyShape;
  accent: CosmosAccent;
};

/** Scene → UI: the pointer is over a zoomable object (detail: { object } or { object: null }) */
export const COSMOS_HOVER_EVENT = "cosmos:hover";
/** Scene → UI: the camera zoomed into an object, or back out ({ object: null }) */
export const COSMOS_FOCUS_EVENT = "cosmos:focus";
/** UI → scene: zoom in / out while focused or in landscape mode (detail: { factor }, < 1 = closer) */
export const COSMOS_ZOOM_EVENT = "cosmos:zoom";
/** UI → scene: leave the zoom and go back to the page */
export const COSMOS_EXIT_EVENT = "cosmos:exit";
/** Scene → UI: a gravitational wave is sweeping across the sky */
export const GRAVITATIONAL_WAVE_EVENT = "cosmos:wave";

/** UI ↔ scene: landscape mode on / off - only the universe, free zoom (detail: { active }) */
export const COSMOS_LANDSCAPE_EVENT = "cosmos:landscape";

export type CosmosObjectDetail = { object: CosmosObject | null };
export type CosmosLandscapeDetail = { active: boolean };
export type CosmosZoomDetail = { factor: number };
