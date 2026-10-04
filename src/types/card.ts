import type { LucideIcon } from "lucide-react";

/** Accent of the icon badge (keeps the palette balanced across the 3 cards) */
export type CardAccent = "violet" | "blue" | "amber";

/** Hover state driven by the parent: one card is focused, the others step back */
export type CardState = "idle" | "active" | "dimmed";

/**
 * Props for the Card component (Bio section)
 * @param icon: Lucide icon shown inside the gradient badge
 * @param title: card title (Neue Montreal Bold)
 * @param description: card body text (Manrope Regular)
 * @param accent: icon badge color
 * @param state: idle / active (hovered) / dimmed (another card is hovered)
 */
export type CardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  accent: CardAccent;
  state?: CardState;
  onHoverStart?: () => void;
  onHoverEnd?: () => void;
};

export const cardAccentStyles: Record<CardAccent, string> = {
  violet: "card-icon-violet text-violet-400",
  blue: "card-icon-blue text-blue-400",
  amber: "card-icon-amber text-amber-400",
};
