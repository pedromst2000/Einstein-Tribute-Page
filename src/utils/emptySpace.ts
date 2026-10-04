/**
 * Content and interactive elements: dragging / the 360° cursor are disabled over them,
 * so the universe can only be rotated from "empty space" (text stays selectable,
 * buttons and the video carousel keep working).
 */
const CONTENT_SELECTOR = [
  "a",
  "button",
  "input",
  "textarea",
  "select",
  "iframe",
  "img",
  "video",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "li",
  "time",
  "blockquote",
  "figure",
  "article",
  "label",
  "header",
  "[role='img']",
  "[role='dialog']",
  "[role='region']",
  "[aria-roledescription='carousel']",
].join(",");

/** True when the pointer is over empty space (only the universe behind it) */
export const isEmptySpace = (target: EventTarget | null): boolean =>
  target instanceof Element && !target.closest(CONTENT_SELECTOR);

/** Fired by the 3D scene the first time the user rotates the universe */
export const COSMOS_INTERACT_EVENT = "cosmos:interact";
