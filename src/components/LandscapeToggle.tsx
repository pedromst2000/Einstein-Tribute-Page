import React, { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Telescope } from "lucide-react";
import { landscape } from "../utils/cosmos/landscape";

type LandscapeToggleProps = {
  /** "corner": laptops+ · "compact": phones/tablets (smaller, same corner) · "header" */
  placement: "corner" | "compact" | "header";
};

/** Enters or leaves the landscape mode (the gallery view): only the universe, free zoom */
const LandscapeToggle: React.FC<LandscapeToggleProps> = ({ placement }) => {
  const { t } = useTranslation();
  const isActive = useSyncExternalStore(
    landscape.subscribe,
    landscape.isActive,
  );
  const isCorner = placement === "corner";
  const isCompact = placement === "compact";
  const label = isActive ? t("landscape.exit") : t("landscape.enter");
  return (
    <button
      type="button"
      onClick={() => landscape.set(!isActive)}
      aria-pressed={isActive}
      aria-label={label}
      title={label}
      className={`flex items-center justify-center rounded-full transition-colors duration-300 cursor-pointer ${
        isCorner || isCompact
          ? `cosmos-control cosmos-control-blue backdrop-blur-md hover:text-blue-300 ${isActive ? "is-active text-blue-300" : "text-slate-200"} ${isCorner ? "size-[52px] 4xl:size-[68px] 5xl:size-[84px]" : "size-[42px]"}`
          : `size-[38px] 4xl:size-[52px] border hover:border-blue-400/70 hover:text-blue-300 ${isActive ? "text-blue-300 border-blue-400/70" : "text-slate-200 border-white/12 bg-white/5"}`
      }`}
    >
      <Telescope
        aria-hidden="true"
        className={
          isCorner
            ? "size-[22px] 4xl:size-[28px] 5xl:size-[34px]"
            : isCompact
              ? "size-[19px]"
              : "size-[17px] 4xl:size-[22px]"
        }
      />
    </button>
  );
};

export default LandscapeToggle;
