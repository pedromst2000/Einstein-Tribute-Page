import React from "react";
import SoundControl from "./SoundControl";
import LandscapeToggle from "./LandscapeToggle";

/**
 * Laptops and desktops (≥ 1024px): the universe controls sit in the bottom-left corner
 * (the explore card moves to their right) and stay available in landscape mode. Phones and tablets have the sound in the header
 * and the landscape mode in the menu.
 */
const CosmosCornerControls: React.FC = () => (
  <div className="fixed left-[24px] bottom-[34px] 4xl:left-[40px] 4xl:bottom-[40px] z-[60] hidden lg:flex flex-col items-center gap-[12px] 4xl:gap-[16px]">
    <LandscapeToggle placement="corner" />
    <SoundControl placement="corner" />
  </div>
);

export default CosmosCornerControls;
