import { createContext, useContext } from "react";

/**
 * True once the loader has faded out (fonts + hero portrait ready).
 * Lets entrance effects (e.g. the typewriter) wait until the page is actually visible.
 */
export const AppReadyContext = createContext<boolean>(true);

export const useAppReady = (): boolean => useContext(AppReadyContext);
