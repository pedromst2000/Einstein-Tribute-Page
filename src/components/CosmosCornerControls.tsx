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
 * Phones and tablets: only the graphics settings, smaller - the sound sits in the header
 * and the landscape mode in the menu; it steps aside while an object is explored (the
 * card covers the bottom of the screen there).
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
      <div className="cosmos-compact-controls fixed left-[14px] bottom-[16px] z-[60] lg:hidden">
        <GraphicsSettings placement="compact" />
      </div>
      {showFps && <FpsCounter />}
    </>
  );
};

export default CosmosCornerControls;
