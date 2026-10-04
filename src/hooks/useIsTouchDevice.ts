import { useState } from "react";

/** True on devices without hover (phones, tablets) - read once on mount */
export const useIsTouchDevice = (): boolean =>
  useState(() => window.matchMedia("(hover: none)").matches)[0];
