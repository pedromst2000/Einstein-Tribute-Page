import React from "react";
import { fpsColor, useFps } from "../hooks/useFps";

/** Frames per second of the page (averaged over half a second), like a game's overlay */
const FpsCounter: React.FC = () => {
  const fps = useFps();
  return (
    <div
      aria-hidden="true"
      className="fixed right-[12px] bottom-[12px] 4xl:right-[24px] 4xl:bottom-[24px] z-[110] rounded-[10px] border border-white/10 bg-slate-950/85 px-[10px] py-[4px] font-manrope-semibold text-[12px] 4xl:text-[16px] tabular-nums text-slate-400 pointer-events-none"
    >
      <span className={fpsColor(fps)}>{fps}</span> FPS
    </div>
  );
};

export default FpsCounter;
