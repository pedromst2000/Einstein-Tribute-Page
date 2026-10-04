import React from "react";
import type { Accent } from "../types/timeline";
import { accentStyles } from "../types/timeline";

type NodeAtomProps = {
  accent: Accent;
};

/**
 * NodeAtom Component (Figma: Node Atom)
 * Solid glowing circle used on the timeline rail.
 */
const NodeAtom: React.FC<NodeAtomProps> = ({ accent }) => {
  return (
    <span
      aria-hidden="true"
      className={`${accentStyles[accent].atom} block rounded-full size-[18px] sm-md:size-[28px] 2xl:size-[32px] 4xl:size-[42px] 5xl:size-[56px]`}
    />
  );
};

export default NodeAtom;
