import React, { useSyncExternalStore } from "react";
import SoundControl from "./SoundControl";
import LandscapeToggle from "./LandscapeToggle";
import GraphicsSettings from "./GraphicsSettings";
import FpsCounter from "./FpsCounter";
import { quality } from "../utils/cosmos/quality";

/**
 * The universe controls in the bottom-left corner.
 * Laptops and desktops (≥ 1024px): graphics settings, landscape mode and sound (the explore
 * card moves to their right), still available in landscape mode.
 * Phones and tablets: the gallery view (landscape mode) and the graphics settings, smaller -
 * the sound sits in the header. They step aside while an object is explored (its card covers
 * the bottom of the screen) and rise above the toolbar in landscape mode.
 */
const CosmosCornerControls: React.FC = () => {
  const { showFps } = useSyncExternalStore(quality.subscribe, quality.get);
  return (
    <>
      <div className="fixed left-[24px] bottom-[34px] 4xl:left-[40px] 4xl:bottom-[40px] z-[60] hidden lg:flex flex-col items-center gap-[12px] 4xl:gap-[16px]">
        <GraphicsSettings placement="corner" />
        <LandscapeToggle placement="corner" />
        <SoundControl placement="corner" />
      </div>
      <div className="cosmos-compact-controls fixed left-[14px] bottom-[16px] z-[60] flex flex-col items-center gap-[10px] lg:hidden">
        <LandscapeToggle placement="compact" />
        <GraphicsSettings placement="compact" />
      </div>
      {showFps && <FpsCounter />}
    </>
  );
};

export default CosmosCornerControls;
