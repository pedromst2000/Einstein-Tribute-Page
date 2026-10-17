/**
 * Accent colors cycling through the timeline (Figma: Purple → Blue → Yellow)
 */
export type Accent = "purple" | "blue" | "amber";

/**
 * A milestone of Einstein's life (src/data/data.json - texts live in the i18n files)
 */
export type TimelineEvent = {
  id: number;
  image: string;
  /** The same photo at half size (150 × 160), for the usual screens */
  imageSmall: string;
  /** Author and licence of the photo (shown under it, linking to the source) */
  credit?: string;
  /** Page the photo comes from (Wikimedia Commons) */
  source?: string;
  year: number;
};

/**
 * Accent-specific classes (full class names so Tailwind can detect them)
 */
export const accentStyles: Record<
  Accent,
  {
    atom: string;
    ripple: string;
    year: string;
    imageBorder: string;
    imageTint: string;
    imageShadow: string;
  }
> = {
  purple: {
    atom: "node-atom-purple",
    ripple: "border-violet-400",
    year: "text-violet-400",
    imageBorder: "border-violet-400",
    imageTint: "timeline-tint-purple",
    imageShadow:
      "drop-shadow-[0px_4px_6px_rgba(201,151,249,0.35)] group-hover:drop-shadow-[0px_10px_20px_rgba(201,151,249,0.45)]",
  },
  blue: {
    atom: "node-atom-blue",
    ripple: "border-blue-400",
    year: "text-blue-400",
    imageBorder: "border-blue-400",
    imageTint: "timeline-tint-blue",
    imageShadow:
      "drop-shadow-[0px_4px_6px_rgba(96,165,250,0.35)] group-hover:drop-shadow-[0px_10px_20px_rgba(96,165,250,0.45)]",
  },
  amber: {
    atom: "node-atom-amber",
    ripple: "border-amber-500",
    year: "text-amber-500",
    imageBorder: "border-amber-500",
    imageTint: "timeline-tint-amber",
    imageShadow:
      "drop-shadow-[0px_4px_6px_rgba(245,158,11,0.35)] group-hover:drop-shadow-[0px_10px_20px_rgba(245,158,11,0.4)]",
  },
};

const ACCENT_ORDER: Accent[] = ["purple", "blue", "amber"];

/** Accent for the event at the given position */
export const accentAt = (index: number): Accent =>
  ACCENT_ORDER[index % ACCENT_ORDER.length];
