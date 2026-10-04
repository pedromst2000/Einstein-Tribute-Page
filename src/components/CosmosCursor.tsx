import React, { useEffect, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from "motion/react";
import { useTranslation } from "react-i18next";
import { Rotate3d, ZoomIn } from "lucide-react";
import { isEmptySpace } from "../utils/emptySpace";
import {
  COSMOS_FOCUS_EVENT,
  COSMOS_HOVER_EVENT,
  type CosmosObject,
  type CosmosObjectDetail,
} from "../utils/cosmos/events";
import { useCosmosObjectText } from "../hooks/useCosmosObjectText";

/**
 * Desktop cursor companion: a small "360°" ring follows the mouse while it is over
 * empty space, telling the visitor the universe can be dragged to look around.
 * Over a black hole or a galaxy it becomes a magnifier with the object's name.
 * While it is visible, the native cursor is hidden.
 */
const HIDE_NATIVE_CURSOR = "cosmos-cursor-none";

const CosmosCursor: React.FC = () => {
  const { t } = useTranslation();
  const [isOverSpace, setIsOverSpace] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hovered, setHovered] = useState<CosmosObject | null>(null);
  const hoveredText = useCosmosObjectText(hovered);
  const [isExploring, setIsExploring] = useState(false);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const smoothX = useSpring(x, { stiffness: 500, damping: 40 });
  const smoothY = useSpring(y, { stiffness: 500, damping: 40 });

  useEffect(() => {
    const handleMove = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      x.set(event.clientX);
      y.set(event.clientY);
      setIsOverSpace(isEmptySpace(event.target));
    };
    const handleDown = (event: PointerEvent): void =>
      setIsDragging(
        event.pointerType === "mouse" && isEmptySpace(event.target),
      );
    const handleUp = (): void => setIsDragging(false);
    const handleLeave = (): void => setIsOverSpace(false);
    const handleHover = (event: Event): void =>
      setHovered((event as CustomEvent<CosmosObjectDetail>).detail.object);
    const handleFocus = (event: Event): void =>
      setIsExploring(
        (event as CustomEvent<CosmosObjectDetail>).detail.object !== null,
      );

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerdown", handleDown, { passive: true });
    window.addEventListener("pointerup", handleUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", handleLeave);
    window.addEventListener(COSMOS_HOVER_EVENT, handleHover);
    window.addEventListener(COSMOS_FOCUS_EVENT, handleFocus);
    return () => {
      window.removeEventListener(COSMOS_HOVER_EVENT, handleHover);
      window.removeEventListener(COSMOS_FOCUS_EVENT, handleFocus);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerdown", handleDown);
      window.removeEventListener("pointerup", handleUp);
      document.documentElement.removeEventListener("mouseleave", handleLeave);
    };
  }, [x, y]);

  // Over the sky only the custom cursor is shown (360° / zoom); over texts, images,
  // videos, links and buttons the native cursor comes back
  const isShown = isOverSpace || isDragging;
  useEffect(() => {
    document.documentElement.classList.toggle(HIDE_NATIVE_CURSOR, isShown);
  }, [isShown]);
  useEffect(
    () => () => document.documentElement.classList.remove(HIDE_NATIVE_CURSOR),
    [],
  );

  return (
    <AnimatePresence>
      {isShown && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed top-0 left-0 z-[60]"
          style={{ x: smoothX, y: smoothY }}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: isDragging ? 0.85 : 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.2 }}
        >
          <div
            className={`-translate-x-1/2 -translate-y-1/2 flex items-center justify-center size-[46px] rounded-full border backdrop-blur-[2px] transition-colors duration-300 ${
              hovered
                ? "border-amber-400/70 bg-amber-500/10"
                : "border-white/25 bg-slate-950/30"
            }`}
          >
            {hovered ? (
              <ZoomIn
                className="size-[18px] text-amber-300"
                strokeWidth={1.8}
              />
            ) : (
              <Rotate3d
                className="size-[18px] text-white/85"
                strokeWidth={1.6}
              />
            )}
          </div>
          <span className="absolute left-[18px] top-[14px] whitespace-nowrap rounded-full bg-slate-950/70 px-[8px] py-[2px] font-manrope-semibold text-[11px] tracking-[0.08em] text-amber-300">
            {hovered && !isExploring
              ? `${hoveredText?.name} · ${t("cosmos.explore.clickToZoom")}`
              : t("cosmos.cursor")}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CosmosCursor;
