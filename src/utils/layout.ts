/**
 * Boxed layout ("frame"): header, main content and footer share the same
 * outer gutter and max width, so the whole page lines up as one frame.
 */
export const PAGE_GUTTER = "px-[12px] sm-md:px-[24px]";

export const FRAME =
  "mx-auto w-full max-w-[1160px] 4xl:max-w-[1640px] 5xl:max-w-[2200px]";

/** Inner horizontal padding inside the frame (matches the header content) */
export const FRAME_PADDING = "px-[14px] sm-md:px-[20px] 4xl:px-[32px]";
