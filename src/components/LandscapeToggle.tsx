import React, { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Telescope } from "lucide-react";
import { landscape } from "../utils/cosmos/landscape";

type LandscapeToggleProps = {
  placement: "corner" | "header" | "menu";
  /** Called after entering the landscape mode (closes the mobile menu) */
  onEnter?: () => void;
};

/** Enters (or, from the corner, also leaves) the landscape mode: only the universe, free zoom */
const LandscapeToggle: React.FC<LandscapeToggleProps> = ({
  placement,
  onEnter,
}) => {
  const { t } = useTranslation();
  const isActive = useSyncExternalStore(
    landscape.subscribe,
    landscape.isActive,
  );
  const enter = (): void => {
    landscape.set(true);
    onEnter?.();
  };

  if (placement === "menu") {
    return (
      <button
        type="button"
        onClick={enter}
        className="flex w-full items-center gap-[12px] py-[13px] font-manrope-medium text-[16px] text-slate-300 border-t border-white/6 cursor-pointer"
      >
        <Telescope aria-hidden="true" className="size-[16px] text-blue-300" />
        {t("landscape.enter")}
      </button>
    );
  }

  const isCorner = placement === "corner";
  const label = isActive ? t("landscape.exit") : t("landscape.enter");
  return (
    <button
      type="button"
      onClick={() => (isActive ? landscape.set(false) : enter())}
      aria-pressed={isActive}
      aria-label={label}
      title={label}
      className={`flex items-center justify-center rounded-full transition-colors duration-300 cursor-pointer ${
        isCorner
          ? `cosmos-control cosmos-control-blue size-[52px] 4xl:size-[68px] 5xl:size-[84px] backdrop-blur-md hover:text-blue-300 ${isActive ? "is-active text-blue-300" : "text-slate-200"}`
          : `size-[38px] 4xl:size-[52px] border hover:border-blue-400/70 hover:text-blue-300 ${isActive ? "text-blue-300 border-blue-400/70" : "text-slate-200 border-white/12 bg-white/5"}`
      }`}
    >
      <Telescope
        aria-hidden="true"
        className={
          isCorner
            ? "size-[22px] 4xl:size-[28px] 5xl:size-[34px]"
            : "size-[17px] 4xl:size-[22px]"
        }
      />
    </button>
  );
};

export default LandscapeToggle;
